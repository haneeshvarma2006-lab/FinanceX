package dev.pages.nestedflow.lefttoday

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class LeftTodayModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val widget: ComponentName
    get() = ComponentName(context, LeftTodayWidget::class.java)

  override fun definition() = ModuleDefinition {
    Name("LeftToday")

    // Money comes as text, in the smallest unit: a JavaScript number would round it.
    Function("show") { counted: Int, left: String, free: String, until: Int, payday: Boolean, symbol: String, unit: Int ->
      LeftTodayWidget.kept(context).edit()
        .putLong("counted", counted.toLong())
        .putLong("left", left.toLong())
        .putLong("free", free.toLong())
        .putLong("until", until.toLong())
        .putBoolean("payday", payday)
        .putString("symbol", symbol)
        .putLong("unit", unit.toLong())
        .apply()
      LeftTodayWidget.draw(context)
    }

    Function("clear") {
      LeftTodayWidget.kept(context).edit().clear().apply()
      LeftTodayWidget.draw(context)
    }

    // Whether it can be offered: not on the home screen yet, and this phone lets an app ask.
    Function("canAdd") {
      val manager = AppWidgetManager.getInstance(context)
      manager.isRequestPinAppWidgetSupported && manager.getAppWidgetIds(widget).isEmpty()
    }

    // Android shows its own "Add to home screen" question.
    Function("add") {
      AppWidgetManager.getInstance(context).requestPinAppWidget(widget, null, null)
    }
  }
}
