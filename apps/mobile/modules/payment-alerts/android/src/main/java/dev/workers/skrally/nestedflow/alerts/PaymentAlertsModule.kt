package dev.workers.skrally.nestedflow.alerts

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** What the app's screens can ask of the receiver. */
class PaymentAlertsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("PaymentAlerts")

    // False in the build made without message access.
    Function("available") {
      try {
        context.packageManager.getReceiverInfo(ComponentName(context, SmsReceiver::class.java), 0)
        true
      } catch (missing: PackageManager.NameNotFoundException) {
        false
      }
    }

    Function("allowed") {
      context.checkSelfPermission(Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED
    }

    Function("running") { AlertSender.address(context) != null }

    Function("start") { address: String -> AlertSender.setAddress(context, address) }

    Function("stop") { AlertSender.setAddress(context, null) }
  }
}
