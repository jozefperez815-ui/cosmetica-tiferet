import React from 'react';

export default function TicketSimulator({ isPos80, fontSize, lineSpacing }) {
  const baseWidth = isPos80 ? 48 : 32;
  const charsPerLine = Math.floor(baseWidth / fontSize);
  const SEP = '-'.repeat(charsPerLine);
  
  // Fake ticket data
  const ticketLines = [
    'Mi Negocio',
    'Calle Falsa 123',
    SEP,
    '20/06/2026 20:45',
    '#001 - MESA 1',
    SEP,
    '1  Sushi Roll          150.00',
    '2  Bebida de Lima      60.00',
    SEP,
    'TOTAL                  210.00',
    SEP,
    '¡Gracias por su compra!'
  ];

  const scale = Number(fontSize) === 1 ? 1 : 2;

  let baseLineHeight = 14;
  if (lineSpacing === '40') baseLineHeight = 18;
  if (lineSpacing === '24') baseLineHeight = 11;
  if (lineSpacing === '16') baseLineHeight = 8;

  // A mono font to simulate the printer
  return (
    <div style={{
      fontFamily: 'monospace',
      background: '#fff',
      color: '#000',
      padding: '16px',
      border: '1px solid #ccc',
      borderRadius: '8px',
      whiteSpace: 'pre',
      width: 'fit-content',
      margin: '0 auto',
      boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'
    }}>
      {ticketLines.map((line, i) => {
        // Pad the line if needed, very basic center
        let text = line;
        if (line === SEP || line.startsWith('Mi Negocio') || line.startsWith('Calle Falsa') || line.startsWith('#001') || line.startsWith('¡Gracias')) {
          const padLeft = Math.floor((charsPerLine - line.length) / 2);
          if (padLeft > 0) {
            text = ' '.repeat(padLeft) + line;
          }
        }
        
        return (
          <div key={i} style={{ 
            fontSize: `${12 * scale}px`, 
            lineHeight: `${baseLineHeight * scale}px`,
            letterSpacing: '0px'
          }}>
            {text}
          </div>
        );
      })}
    </div>
  );
}
