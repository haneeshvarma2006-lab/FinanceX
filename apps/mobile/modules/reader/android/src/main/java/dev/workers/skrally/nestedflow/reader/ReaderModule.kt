package dev.workers.skrally.nestedflow.reader

import android.content.Context
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.encryption.InvalidPasswordException
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/** Reads statements and bills on the phone. No file is sent anywhere. */
class ReaderModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun fileAt(uri: String) = File(requireNotNull(Uri.parse(uri).path))

  override fun definition() = ModuleDefinition {
    Name("Reader")

    AsyncFunction("readPdf") { uri: String, password: String? ->
      PDFBoxResourceLoader.init(context)
      try {
        PdfWords.read(fileAt(uri), password)
      } catch (locked: InvalidPasswordException) {
        throw CodedException("LOCKED", "This PDF needs a password", locked)
      }
    }

    AsyncFunction("readPhoto") { uri: String, promise: Promise ->
      val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      reader.process(InputImage.fromFilePath(context, Uri.parse(uri)))
        .addOnSuccessListener { found ->
          promise.resolve(
            found.textBlocks.flatMap { it.lines }.map { line ->
              mapOf(
                "text" to line.text,
                "corners" to line.cornerPoints.orEmpty().flatMap { listOf(it.x, it.y) },
              )
            },
          )
        }
        .addOnFailureListener { promise.reject("UNREADABLE", it.message, it) }
        .addOnCompleteListener { reader.close() }
    }

    AsyncFunction("readText") { uri: String -> fileAt(uri).readText() }

    // The pickers leave a copy in the app's own cache.
    AsyncFunction("forget") { uri: String -> fileAt(uri).delete() }
  }
}
