package dev.pages.nestedflow.lefttoday

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.widget.RemoteViews
import java.util.TimeZone

/** "Left today" on the home screen. It draws what the app last gave it, and asks nobody. */
class LeftTodayWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) = draw(context)

  companion object {
    fun kept(context: Context) = context.getSharedPreferences("left_today", Context.MODE_PRIVATE)

    private fun today() = System.currentTimeMillis().let { (it + TimeZone.getDefault().getOffset(it)) / 86_400_000 }

    fun draw(context: Context) {
      val saved = kept(context)
      val views = RemoteViews(context.packageName, R.layout.left_today)
      val words = saved.takeIf { it.contains("counted") }?.let {
        LeftToday.on(
          today(),
          saved.getLong("counted", 0),
          saved.getLong("left", 0),
          saved.getLong("free", 0),
          saved.getLong("until", 0),
          saved.getBoolean("payday", false),
          saved.getString("symbol", ""),
          saved.getLong("unit", 100),
        )
      }
      views.setTextViewText(R.id.left_today_amount, words?.amount ?: "–")
      views.setTextViewText(R.id.left_today_note, words?.note ?: "Open the app")
      context.packageManager.getLaunchIntentForPackage(context.packageName)?.let { open ->
        val tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE)
        views.setOnClickPendingIntent(R.id.left_today, tap)
      }
      AppWidgetManager.getInstance(context)
        .updateAppWidget(ComponentName(context, LeftTodayWidget::class.java), views)
    }
  }
}
