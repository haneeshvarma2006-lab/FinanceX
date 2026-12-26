# PDFBox finds its own parts by name, such as the ones that open locked files.
-keep class com.tom_roush.** { *; }
# Only for JPEG 2000 pictures inside a PDF, which are never drawn.
-dontwarn com.gemalto.jp2.**
# ML Kit starts its parts by name, and its own rule for them no longer keeps how they are made.
-keep class * implements com.google.firebase.components.ComponentRegistrar { <init>(); }
