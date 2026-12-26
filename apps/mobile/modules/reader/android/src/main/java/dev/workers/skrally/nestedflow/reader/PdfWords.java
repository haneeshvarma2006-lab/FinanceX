package dev.workers.skrally.nestedflow.reader;

import com.tom_roush.pdfbox.pdmodel.PDDocument;
import com.tom_roush.pdfbox.text.PDFTextStripper;
import com.tom_roush.pdfbox.text.TextPosition;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** The words of a PDF and where each is printed, page by page. `y` grows upwards. */
final class PdfWords extends PDFTextStripper {
  private static final int MAX_PAGES = 60;

  private final List<Map<String, Object>> words = new ArrayList<>();
  private final StringBuilder text = new StringBuilder();
  private float x;
  private float y;
  private float end;
  private float height;

  private PdfWords() throws IOException {}

  static List<List<Map<String, Object>>> read(File file, String password) throws IOException {
    try (PDDocument document = PDDocument.load(file, password == null ? "" : password)) {
      List<List<Map<String, Object>>> pages = new ArrayList<>();
      for (int page = 1; page <= Math.min(document.getNumberOfPages(), MAX_PAGES); page++) {
        PdfWords reader = new PdfWords();
        reader.setStartPage(page);
        reader.setEndPage(page);
        reader.getText(document);
        reader.finishWord();
        pages.add(reader.words);
      }
      return pages;
    }
  }

  /** Letters come in the order they were drawn. A space, a gap or a new line ends a word. */
  @Override
  protected void processTextPosition(TextPosition letter) {
    String drawn = letter.getUnicode();
    if (drawn == null || drawn.trim().isEmpty()) {
      finishWord();
      return;
    }
    float left = letter.getXDirAdj();
    float line = -letter.getYDirAdj();
    float size = letter.getYScale();
    if (text.length() > 0
        && (Math.abs(line - y) > 1 || left - end > size * 0.1f || left < end - size * 0.1f)) {
      finishWord();
    }
    if (text.length() == 0) {
      x = left;
      y = line;
      height = size;
    }
    text.append(drawn);
    end = left + letter.getWidthDirAdj();
  }

  private void finishWord() {
    if (text.length() == 0) return;
    Map<String, Object> word = new HashMap<>();
    word.put("text", text.toString());
    word.put("x", x);
    word.put("y", y);
    word.put("width", end - x);
    word.put("height", height);
    words.add(word);
    text.setLength(0);
  }
}
