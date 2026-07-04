import { Construction } from 'lucide-react';
import './JointStoresPage.css';

export default function JointStoresPage() {
  return (
    <div className="joint-stores-page" style={{ 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center', 
      minHeight: '80vh' 
    }}>
      <div style={{
        textAlign: 'center',
        padding: '40px',
        maxWidth: '500px'
      }}>
        <div style={{
          backgroundColor: 'rgba(99, 102, 241, 0.1)',
          color: 'var(--accent-primary)',
          width: '80px',
          height: '80px',
          borderRadius: '50%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 24px auto'
        }}>
          <Construction size={40} />
        </div>
        <h2 style={{ fontSize: '1.5rem', color: 'var(--text-primary)', marginBottom: '16px' }}>
          Sección en Progreso
        </h2>
        <p style={{ color: 'var(--text-secondary)', lineHeight: '1.6' }}>
          Estamos trabajando para rediseñar y pulir por completo la experiencia de las Tiendas Conjuntas. 
          ¡Mantente atento a las próximas actualizaciones!
        </p>
      </div>
    </div>
  );
}
