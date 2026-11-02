# Printable wiring sheets

- `Kisan_Mitra_wiring_sheet_A3.pdf` / `.png`: all four diagrams, the pin table and the safety checklist on **one A3 landscape page**. The PNG is 300 dpi at A3 (4959 x 3509 pixels).
- `Kisan_Mitra_wiring_pages_A4.pdf`: the same four diagrams, one per **A4 landscape page**, with larger text. Use this if you only have an A4 printer.

Print at 100% / "actual size", not "fit to page" with margins added. On A4 the A3 sheet shrinks to about 70% and its small labels become hard to read.

Rebuild after changing a diagram or a pin:

```bash
python hardware/tools/make_fritzing_style.py     # redraw the four diagrams in hardware/diagrams/
python hardware/tools/make_print_sheet.py        # rebuild the two HTML sheets
# then, with Google Chrome (path shown for macOS), in hardware/print/:
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$CHROME" --headless=new --no-pdf-header-footer --print-to-pdf=Kisan_Mitra_wiring_sheet_A3.pdf  file://$PWD/sheet_A3.html
"$CHROME" --headless=new --no-pdf-header-footer --print-to-pdf=Kisan_Mitra_wiring_pages_A4.pdf  file://$PWD/sheet_A4_pages.html
"$CHROME" --headless=new --hide-scrollbars --force-device-scale-factor=3.125 --window-size=1587,1123 --screenshot=Kisan_Mitra_wiring_sheet_A3.png file://$PWD/sheet_A3.html
```
