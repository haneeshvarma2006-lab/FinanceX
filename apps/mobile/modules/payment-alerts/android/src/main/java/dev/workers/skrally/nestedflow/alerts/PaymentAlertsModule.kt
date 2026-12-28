package dev.workers.skrally.nestedflow.alerts

import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.provider.Telephony
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** What the app's screens can ask of the listener. */
class PaymentAlertsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val listener: ComponentName
    get() = ComponentName(context, PaymentListener::class.java)

  override fun definition() = ModuleDefinition {
    Name("PaymentAlerts")

    // False in the build made without notification access.
    Function("available") {
      try {
        context.packageManager.getServiceInfo(listener, 0)
        true
      } catch (missing: PackageManager.NameNotFoundException) {
        false
      }
    }

    Function("allowed") {
      NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
    }

    // Android has no Allow button for this: it is a switch in its settings.
    Function("ask") {
      val all = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
      val ours = Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
        .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, listener.flattenToString())
      val open = { page: Intent -> context.startActivity(page.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
      try {
        open(if (Build.VERSION.SDK_INT >= 30) ours else all)
      } catch (missing: ActivityNotFoundException) {
        open(all)
      }
    }

    // Every app that can pay by UPI, and the messages app, where banks write.
    Function("apps") {
      val installed = context.packageManager
      val messages = Telephony.Sms.getDefaultSmsPackage(context)
      val pays = installed
        .queryIntentActivities(Intent(Intent.ACTION_VIEW, Uri.parse("upi://pay")), 0)
        .map { it.activityInfo.packageName }
        // WhatsApp pays too, but what it shows is people's chats.
        .filterNot { it.startsWith("com.whatsapp") }
      (listOfNotNull(messages) + pays).distinct().mapNotNull { id ->
        try {
          val name = installed.getApplicationLabel(installed.getApplicationInfo(id, 0)).toString()
          mapOf("id" to id, "name" to name, "messages" to (id == messages))
        } catch (gone: PackageManager.NameNotFoundException) {
          null
        }
      }
    }

    Function("chosen") { AlertSender.apps(context).toList() }

    Function("choose") { apps: List<String> -> AlertSender.setApps(context, apps.toSet()) }

    Function("running") { AlertSender.address(context) != null && AlertSender.apps(context).isNotEmpty() }

    Function("start") { address: String -> AlertSender.setAddress(context, address) }

    Function("stop") { AlertSender.setAddress(context, null) }
  }
}
