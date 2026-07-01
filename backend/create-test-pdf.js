const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const fs = require('fs');

async function create() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);

  const page1 = doc.addPage([595, 842]);
  page1.drawText('Hydraulic Pump XR-200 Service Manual - Page 1', {
    x: 50, y: 780, size: 14, font, color: rgb(0, 0, 0)
  });
  page1.drawText('This page covers the pressure relief valve assembly and its maintenance procedures.', {
    x: 50, y: 740, size: 11, font
  });
  page1.drawText('To reset the pressure relief valve after an overpressure event, first close the main', {
    x: 50, y: 710, size: 11, font
  });
  page1.drawText('inlet valve and release residual pressure using the manual bleed port (located on the', {
    x: 50, y: 690, size: 11, font
  });
  page1.drawText('top of the pump housing). Replace the valve spring if pressure cannot be re-seated.', {
    x: 50, y: 670, size: 11, font
  });

  const page2 = doc.addPage([595, 842]);
  page2.drawText('Hydraulic Pump XR-200 Service Manual - Page 2', {
    x: 50, y: 780, size: 14, font, color: rgb(0, 0, 0)
  });
  page2.drawText('Troubleshooting: Pump not building pressure', {
    x: 50, y: 740, size: 11, font
  });
  page2.drawText('If the pump fails to build sufficient pressure, check the following in order:', {
    x: 50, y: 710, size: 11, font
  });
  page2.drawText('1. Verify hydraulic fluid level is within the MIN/MAX markers on the reservoir.', {
    x: 50, y: 690, size: 11, font
  });
  page2.drawText('2. Inspect all hose connections for leaks or loose fittings.', {
    x: 50, y: 670, size: 11, font
  });
  page2.drawText('3. Check filter condition - a blocked filter will cause severe pressure drops.', {
    x: 50, y: 650, size: 11, font
  });

  const bytes = await doc.save();
  fs.writeFileSync('test-manual-clean.pdf', bytes);
  console.log('Created clean test-manual-clean.pdf');
}

create();
