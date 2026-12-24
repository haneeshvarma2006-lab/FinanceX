package dev.workers.skrally.nestedflow.alerts

import android.app.NotificationManager
import android.content.ActivityNotFoundException
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** What the app's screens can ask of the listener. */
class PaymentAlertsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val listener
    get() = ComponentName(context, AlertListener::class.java)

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
      if (Build.VERSION.SDK_INT >= 27) {
        // The list below is written a moment later, so someone quickly back would still read "no".
        context.getSystemService(NotificationManager::class.java)
          .isNotificationListenerAccessGranted(listener)
      } else {
        NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
      }
    }

    Function("running") { AlertSender.address(context) != null }

    Function("start") { address: String -> AlertSender.setAddress(context, address) }

    Function("stop") { AlertSender.setAddress(context, null) }

    // The phone's own screen, where only the person can give access.
    Function("openSettings") {
      val list = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
      val own = Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
        .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, listener.flattenToString())
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      try {
        activity.startActivity(if (Build.VERSION.SDK_INT >= 30) own else list)
      } catch (missing: ActivityNotFoundException) {
        activity.startActivity(list)
      }
    }
  }
}
