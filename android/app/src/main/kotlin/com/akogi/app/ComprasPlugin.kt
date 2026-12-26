package com.akogi.app

import android.os.Handler
import android.os.Looper
import com.android.billingclient.api.AcknowledgePurchaseParams
import com.android.billingclient.api.BillingClient
import com.android.billingclient.api.BillingClient.BillingResponseCode
import com.android.billingclient.api.BillingClient.ProductType
import com.android.billingclient.api.BillingClientStateListener
import com.android.billingclient.api.BillingFlowParams
import com.android.billingclient.api.BillingFlowParams.ProductDetailsParams
import com.android.billingclient.api.BillingResult
import com.android.billingclient.api.PendingPurchasesParams
import com.android.billingclient.api.ProductDetails
import com.android.billingclient.api.Purchase
import com.android.billingclient.api.Purchase.PurchaseState
import com.android.billingclient.api.QueryProductDetailsParams
import com.android.billingclient.api.QueryPurchasesParams
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/** Tiene que llamarse igual en Google Play Console. */
private const val PRODUCTO = "entrenador"
private const val ESPERA_MAX = 10_000L

/** Compra única del entrenador completo (src/lib/compras.ts). Google Play responde en cualquier hilo: todo se atiende en el principal. */
@CapacitorPlugin(name = "Compras")
class ComprasPlugin : Plugin() {
    private lateinit var tienda: BillingClient
    private val esperando = mutableListOf<(BillingResult) -> Unit>()
    private val reloj = Handler(Looper.getMainLooper())
    private var enCurso: PluginCall? = null

    override fun load() {
        tienda = BillingClient.newBuilder(context)
            .setListener { resultado, compras -> enPrincipal { alPagar(resultado, compras.orEmpty()) } }
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build()
    }

    override fun handleOnDestroy() {
        reloj.removeCallbacksAndMessages(null)
        tienda.endConnection()
    }

    /** Sin `comprado` en la respuesta, no se pudo comprobar. */
    @PluginMethod
    fun consultar(call: PluginCall) = conectar { conexion ->
        if (!conexion.bien) return@conectar call.reject(conexion.debugMessage)
        val pregunta = QueryPurchasesParams.newBuilder().setProductType(ProductType.INAPP).build()
        tienda.queryPurchasesAsync(pregunta) { resultado, compras ->
            enPrincipal {
                val respuesta = if (resultado.bien) revisar(compras) else JSObject().put("pendiente", false)
                if (respuesta.getBool("comprado") == true) return@enPrincipal call.resolve(respuesta)
                buscarProducto { producto -> call.resolve(respuesta.put("precio", producto?.oferta?.formattedPrice)) }
            }
        }
    }

    /** Responde como `consultar`, cuando se cierra la ventana de pago. Cancelar no es un error. */
    @PluginMethod
    fun comprar(call: PluginCall) = conectar { conexion ->
        if (!conexion.bien) return@conectar call.reject(conexion.debugMessage)
        if (enCurso != null) return@conectar call.reject("Ya hay una compra en marcha")
        enCurso = call
        buscarProducto { producto ->
            val oferta = producto?.oferta?.offerToken ?: return@buscarProducto terminar { it.reject("Google Play no lo ofrece ahora") }
            val articulo = ProductDetailsParams.newBuilder().setProductDetails(producto).setOfferToken(oferta).build()
            val apertura = tienda.launchBillingFlow(activity, BillingFlowParams.newBuilder().setProductDetailsParamsList(listOf(articulo)).build())
            if (!apertura.bien) alPagar(apertura, emptyList())
        }
    }

    /** También llega sin haber pulsado comprar: un pago en efectivo que se confirma más tarde. */
    private fun alPagar(resultado: BillingResult, compras: List<Purchase>) {
        when (resultado.responseCode) {
            BillingResponseCode.OK -> {
                val respuesta = revisar(compras)
                terminar { it.resolve(respuesta) }
                notifyListeners("cambio", JSObject())
            }
            // Ya era suyo: la aplicación pregunta después y lo encuentra.
            BillingResponseCode.USER_CANCELED, BillingResponseCode.ITEM_ALREADY_OWNED -> terminar { it.resolve(JSObject().put("pendiente", false)) }
            else -> terminar { it.reject(resultado.debugMessage) }
        }
    }

    /** Google devuelve el dinero si no se confirma en tres días. Si falla, se reintenta en la próxima consulta. */
    private fun revisar(compras: List<Purchase>): JSObject {
        val propias = compras.filter { PRODUCTO in it.products }
        propias.filter { it.purchaseState == PurchaseState.PURCHASED && !it.isAcknowledged }.forEach {
            tienda.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(it.purchaseToken).build()) {}
        }
        return JSObject()
            .put("comprado", propias.any { it.purchaseState == PurchaseState.PURCHASED })
            .put("pendiente", propias.any { it.purchaseState == PurchaseState.PENDING })
    }

    private fun buscarProducto(alTener: (ProductDetails?) -> Unit) {
        val producto = QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCTO).setProductType(ProductType.INAPP).build()
        tienda.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(listOf(producto)).build()) { _, resultado ->
            enPrincipal { alTener(resultado.productDetailsList.firstOrNull()) }
        }
    }

    private fun conectar(alTener: (BillingResult) -> Unit) = enPrincipal {
        if (tienda.isReady) return@enPrincipal alTener(respuesta(BillingResponseCode.OK))
        esperando += alTener
        if (esperando.size > 1) return@enPrincipal // ya se está conectando
        reloj.postDelayed({ avisar(respuesta(BillingResponseCode.SERVICE_UNAVAILABLE)) }, ESPERA_MAX) // en un teléfono sin Google Play podría no responder
        tienda.startConnection(object : BillingClientStateListener {
            override fun onBillingSetupFinished(resultado: BillingResult) = avisar(resultado)
            override fun onBillingServiceDisconnected() = avisar(respuesta(BillingResponseCode.SERVICE_DISCONNECTED))
        })
    }

    private fun avisar(resultado: BillingResult) = enPrincipal {
        reloj.removeCallbacksAndMessages(null)
        val lista = esperando.toList()
        esperando.clear()
        lista.forEach { it(resultado) }
    }

    private fun terminar(responder: (PluginCall) -> Unit) {
        val call = enCurso ?: return
        enCurso = null
        responder(call)
    }

    private fun enPrincipal(accion: () -> Unit) = bridge.executeOnMainThread(accion)
    private fun respuesta(codigo: Int) = BillingResult.newBuilder().setResponseCode(codigo).build()
    private val BillingResult.bien get() = responseCode == BillingResponseCode.OK
    private val ProductDetails.oferta get() = oneTimePurchaseOfferDetailsList?.firstOrNull()
}
