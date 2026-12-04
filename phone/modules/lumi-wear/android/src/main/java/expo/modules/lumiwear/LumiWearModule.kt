package expo.modules.lumiwear

import android.os.Bundle
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.MessageClient
import com.google.android.gms.wearable.MessageEvent
import com.google.android.gms.wearable.Wearable
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Phone side of the phone <-> watch link (Wear OS Data Layer, MessageClient).
 * The watch app must use the same applicationId and signing key.
 */
class LumiWearModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val listener = MessageClient.OnMessageReceivedListener { event: MessageEvent ->
    sendEvent("onMessage", Bundle().apply {
      putString("path", event.path)
      putString("text", String(event.data, Charsets.UTF_8))
      putString("from", event.sourceNodeId)
    })
  }

  override fun definition() = ModuleDefinition {
    Name("LumiWear")
    Events("onMessage")

    OnStartObserving { Wearable.getMessageClient(context).addListener(listener) }
    OnStopObserving { Wearable.getMessageClient(context).removeListener(listener) }

    // List paired, connected watches: [{ id, name }]
    AsyncFunction("getConnectedNodes") {
      Tasks.await(Wearable.getNodeClient(context).connectedNodes)
        .map { mapOf("id" to it.id, "name" to it.displayName) }
    }

    // Send a text message to every connected watch. Returns how many got it.
    AsyncFunction("sendMessage") { path: String, text: String ->
      val nodes = Tasks.await(Wearable.getNodeClient(context).connectedNodes)
      val client = Wearable.getMessageClient(context)
      nodes.forEach { Tasks.await(client.sendMessage(it.id, path, text.toByteArray(Charsets.UTF_8))) }
      nodes.size
    }
  }
}
