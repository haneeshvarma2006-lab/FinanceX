# PDFBox finds its own parts by name, such as the ones that open locked files.
-keep class com.tom_roush.** { *; }
# Only for JPEG 2000 pictures inside a PDF, which are never drawn.
-dontwarn com.gemalto.jp2.**
