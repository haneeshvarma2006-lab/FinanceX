package dev.workers.skrally.nestedflow.reader

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle

/** A message shared to the app opens "Add a payment", filled in from it. Nothing is saved until the person does. */
class ShareActivity : Activity() {
  override fun onCreate(state: Bundle?) {
    super.onCreate(state)
    val text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.take(1000)?.toString().orEmpty()
    val link = Uri.Builder().scheme("nestedflow").authority("message").appendQueryParameter("text", text)
    startActivity(Intent(Intent.ACTION_VIEW, link.build()).setPackage(packageName))
    finish()
  }
}
