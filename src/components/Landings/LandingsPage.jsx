import React, { useState, useMemo, useRef } from 'react';
import { Palette, Edit2, GripVertical, Trash2, Plus, Star, Circle, MessageCircle, Link, FileText, Wifi, HelpCircle, Copy, Check, ExternalLink, Globe } from 'lucide-react';
import EmojiPicker from './EmojiPicker';
import './LandingsPage.css';


import { useSettings } from '../../contexts/SettingsContext';
import { supabase } from '../../services/supabaseClient';

import { useAuth } from '../../contexts/AuthContext';

export default function LandingsPage() {
  const { user } = useAuth();
  const { settings, updateSettings } = useSettings();
  const [title, setTitle] = useState('🤩 Bienvenid@s a SushiMathi');
  const [description, setDescription] = useState('Sushimathi es el punto ideal para disfrutar sushi, ramen y antojos asiáticos en un ambiente familiar y casual con sabores irresistibles y calidad en cada bocado');
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [slugInput, setSlugInput] = useState('');

  // Logo
  const [storeLogo, setStoreLogo] = useState('');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoInputRef = useRef(null);

  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [isEditingWhatsapp, setIsEditingWhatsapp] = useState(false);

  // Gallery
  const [galleryActive, setGalleryActive] = useState(true);
  const [galleryTitle, setGalleryTitle] = useState('Galería');
  const [galleryImages, setGalleryImages] = useState([]);

  // Horarios
  const [openingTime, setOpeningTime] = useState('09:00');
  const [closingTime, setClosingTime] = useState('22:00');
  const [acceptFutureOrders, setAcceptFutureOrders] = useState(false);
  const [autoSchedule, setAutoSchedule] = useState(false);

  // Load from Context
  React.useEffect(() => {
    if (!settings || Object.keys(settings).length === 0) return;
    if (settings.landing_title) setTitle(settings.landing_title);
    if (settings.store_slug) setSlugInput(settings.store_slug);
    if (settings.landing_description) setDescription(settings.landing_description);
    if (settings.whatsapp_phone) setWhatsappPhone(settings.whatsapp_phone);
    if (settings.store_logo) setStoreLogo(settings.store_logo);
    if (settings.accept_orders !== undefined) setIsOpen(settings.accept_orders !== 'false');
    if (settings.landing_show_gallery) setGalleryActive(settings.landing_show_gallery === 'true');
    if (settings.landing_gallery_title) setGalleryTitle(settings.landing_gallery_title);
    if (settings.landing_gallery_images) {
      try { setGalleryImages(JSON.parse(settings.landing_gallery_images)); } catch (e) {}
    }
    if (settings.opening_time) setOpeningTime(settings.opening_time);
    if (settings.closing_time) setClosingTime(settings.closing_time);
    if (settings.accept_future_orders !== undefined) setAcceptFutureOrders(settings.accept_future_orders === 'true');
    if (settings.auto_schedule !== undefined) setAutoSchedule(settings.auto_schedule === 'true');
  }, [settings]);

  // Auto-generate store_slug from store_name if it doesn't exist
  React.useEffect(() => {
    if (settings && settings.store_name && !settings.store_slug && !saving) {
      const newSlug = settings.store_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      saveSettings('store_slug', newSlug);
    }
  }, [settings?.store_name, settings?.store_slug]);

  // Save to DB automatically via context
  const saveSettings = async (key, value) => {
    setSaving(key);
    try {
      await updateSettings({ [key]: value });
      setTimeout(() => setSaving(null), 1500);
    } catch (err) {
      console.error('Error guardando landing setting:', err);
      setSaving(null);
    }
  };

  const fileToBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = error => reject(error);
  });

  const handleLogoUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('El logo no debe superar 5MB');
      return;
    }

    setUploadingLogo(true);
    try {
      const bareFilename = `logo-${Date.now()}-${file.name.replace(/\\s+/g, '_')}`;

      const { data: uploadData, error: fnError } = await supabase.functions.invoke('get-r2-upload-url', {
        body: { filename: bareFilename, contentType: file.type || 'image/png', type: 'logos' }
      });
      if (fnError || !uploadData) throw new Error(`Edge Function error: ${fnError?.message}`);

      let finalUrl = uploadData.publicUrl;
      if (uploadData.signedUrl !== 'mock_url') {
        const uploadRes = await fetch(uploadData.signedUrl, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': file.type || 'image/png' }
        });
        if (!uploadRes.ok) throw new Error(`R2 upload failed: ${uploadRes.statusText}`);
      } else {
        finalUrl = await fileToBase64(file);
      }

      setStoreLogo(finalUrl);
      saveSettings('store_logo', finalUrl);
    } catch (err) {
      console.error('Error subiendo logo:', err);
    } finally {
      setUploadingLogo(false);
    }
    // Reset input so re-selecting same file triggers onChange
    e.target.value = '';
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert("Tamaño máximo 10MB");
      return;
    }

    try {
      const bareFilename = `img-${Date.now()}-${file.name.replace(/\\s+/g, '_')}`;

      const { data: uploadData, error: fnError } = await supabase.functions.invoke('get-r2-upload-url', {
        body: { filename: bareFilename, contentType: file.type || 'image/png', type: 'gallery' }
      });
      if (fnError || !uploadData) throw new Error(`Edge Function error: ${fnError?.message}`);

      let finalUrl = uploadData.publicUrl;
      if (uploadData.signedUrl !== 'mock_url') {
        const uploadRes = await fetch(uploadData.signedUrl, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': file.type || 'image/png' }
        });
        if (!uploadRes.ok) throw new Error(`R2 upload failed: ${uploadRes.statusText}`);
      } else {
        finalUrl = await fileToBase64(file);
      }

      const newImages = [...galleryImages, finalUrl];
      setGalleryImages(newImages);
      saveSettings('landing_gallery_images', JSON.stringify(newImages));
    } catch (err) {
      console.error("Upload error", err);
      alert("Hubo un error al subir la imagen a Supabase. Recuerda ejecutar el código SQL en tu panel de Supabase.");
    }
  };

  const removeImage = (index) => {
    const newImages = [...galleryImages];
    newImages.splice(index, 1);
    setGalleryImages(newImages);
    saveSettings('landing_gallery_images', JSON.stringify(newImages));
  };
  
  // Toggles state
  const [isFavorite, setIsFavorite] = useState(true);
  const [isOpen, setIsOpen] = useState(true);
  const [canOrderHere, setCanOrderHere] = useState(true);

  // Emoji Picker state for different inputs
  const [emojiPickerKey, setEmojiPickerKey] = useState(null);

  // Buttons state mimicking screenshot
  const [buttons, setButtons] = useState([
    { id: 1, type: 'link', name: 'Menú', url: `/menu/${settings?.store_slug || user?.store_id || 'default'}`, isMandatory: true },
    { id: 2, type: 'whatsapp', name: 'Whatsapp', icon: 'Whatsapp', country: '🇲🇽', number: '982 433 9810', active: true, isMandatory: false },
    { id: 3, type: 'survey', name: 'Encuesta', url: '', active: true, isMandatory: false }
  ]);

  const insertEmoji = (emoji, type, id) => {
    if (type === 'title') {
      const newTitle = emoji + ' ' + title;
      setTitle(newTitle);
      saveSettings('landing_title', newTitle);
    } else if (type === 'button') {
      setButtons(buttons.map(b => b.id === id ? { ...b, name: emoji + ' ' + b.name } : b));
    }
  };

  return (
    <div className="landings-page">
      <div className="landings-page__header">
        <h1 className="landings-page__title">Página de bienvenida</h1>
        <button className="landings-page__btn-outline">
          <Palette size={18} />
          Apariencia
        </button>
      </div>

      <div className="landings-page__content">

        {/* URL PÚBLICA DEL MENÚ */}
        <div className="landings-card landings-public-url-card">
          <div className="landings-public-url__header">
            <div className="landings-public-url__icon-wrapper">
              <Globe size={22} />
            </div>
            <div>
              <h2 className="landings-public-url__title">URL pública del menú</h2>
              <p className="landings-public-url__subtitle">Comparte este enlace con tus clientes para que vean el menú y hagan pedidos</p>
            </div>
          </div>
          <div className="landings-public-url__bar" style={{ display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'flex-start', padding: '0 20px 20px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', flex: 1, background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '8px', overflow: 'hidden' }}>
                <span style={{ padding: '12px 0 12px 16px', color: '#6b7280', fontSize: '14px' }}>
                  {window.location.origin}/menu/
                </span>
                <input 
                  type="text" 
                  value={slugInput || ''}
                  onChange={(e) => setSlugInput(e.target.value.toLowerCase().replace(/[^a-z0-9\-]/g, ''))}
                  onBlur={() => {
                    if (slugInput && slugInput !== settings?.store_slug) {
                      saveSettings('store_slug', slugInput);
                    }
                  }}
                  placeholder={user?.store_id?.substring(0, 8) || 'tu-negocio'}
                  style={{ flex: 1, border: 'none', background: 'transparent', padding: '12px 16px 12px 4px', fontSize: '14px', color: '#111827', outline: 'none', width: '100%' }}
                />
              </div>

              <button 
                onClick={() => {
                  if (slugInput) {
                    saveSettings('store_slug', slugInput);
                  }
                }}
                style={{ background: saving === 'store_slug' ? '#059669' : '#10b981', color: 'white', border: 'none', padding: '0 16px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', height: '42px', transition: 'background 0.2s' }}
              >
                {saving === 'store_slug' ? '¡Guardado!' : 'Guardar'}
              </button>

              <button
                className={`landings-public-url__copy-btn ${copied ? 'landings-public-url__copy-btn--copied' : ''}`}
                onClick={() => {
                  navigator.clipboard.writeText(`${window.location.origin}/menu/${slugInput || settings?.store_slug || user?.store_id}`);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                title="Copiar URL"
              >
                {copied ? <><Check size={16} /> Copiado</> : <><Copy size={16} /> Copiar</>}
              </button>
              <a
                className="landings-public-url__open-btn"
                href={`/menu/${slugInput || settings?.store_slug || user?.store_id || 'default'}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir en nueva pestaña"
              >
                <ExternalLink size={16} /> Abrir
              </a>
            </div>
            <span style={{ fontSize: '12px', color: '#6b7280' }}>Puedes personalizar el enlace de tu menú cambiando el texto dentro de la caja y presionando Guardar.</span>
          </div>
        </div>
        
        {/* SECCIÓN PRINCIPAL */}
        <div className="landings-card">
          <h2 className="landings-page__section-title">Sección principal</h2>
          
          <div className="landings-main-info__top">
            <div className="landings-main-info__logo-wrapper">
              {storeLogo ? (
                <img src={storeLogo} alt="Logo" className="landings-main-info__logo" />
              ) : (
                <div className="landings-main-info__logo-placeholder">🍣</div>
              )}
              <button
                className="landings-main-info__edit-logo"
                onClick={() => logoInputRef.current?.click()}
                disabled={uploadingLogo}
                title="Cambiar logo"
              >
                {uploadingLogo ? '...' : <Edit2 size={12} />}
              </button>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png, image/jpeg, image/webp"
                style={{ display: 'none' }}
                onChange={handleLogoUpload}
              />
            </div>
            
            <div className="landings-main-info__controls">
              <div className="landings-badge-control">
                <Star size={16} className={`landings-badge-control--star ${!isFavorite ? 'inactive' : ''}`} fill={isFavorite ? 'currentColor' : 'none'} />
                <label className="landings-switch">
                  <input type="checkbox" checked={isFavorite} onChange={(e) => setIsFavorite(e.target.checked)} />
                  <span className="landings-switch-slider"></span>
                </label>
                <InfoIcon />
              </div>

              <div className="landings-badge-control landings-badge-control--status">
                <div className="dot" style={{ backgroundColor: isOpen ? '#10b981' : '#ef4444' }}></div>
                <span>{isOpen ? 'Abierto' : 'Cerrado'}</span>
                <label className="landings-switch">
                  <input type="checkbox" checked={isOpen} onChange={(e) => {
                    const newVal = e.target.checked;
                    setIsOpen(newVal);
                    saveSettings('accept_orders', String(newVal));
                  }} />
                  <span className="landings-switch-slider"></span>
                </label>
              </div>

              <div className="landings-badge-control">
                <InfoIcon />
                <span>Solicitar servicio</span>
                <label className="landings-switch">
                  <input type="checkbox" checked={canOrderHere} onChange={(e) => setCanOrderHere(e.target.checked)} />
                  <span className="landings-switch-slider"></span>
                </label>
              </div>

              <button className="landings-link-edit">Edición de redes sociales</button>
            </div>
          </div>

          <div className="landings-input-group">
            <label>Título</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <div className={`landings-input-wrapper ${emojiPickerKey === 'title' ? 'focused' : ''}`} style={{ flex: 1 }}>
                <button className="landings-input-emoji-btn" onClick={() => setEmojiPickerKey(emojiPickerKey === 'title' ? null : 'title')}>
                  {title.match(/^[\p{Emoji}]/u) ? title.match(/^[\p{Emoji}]/u)[0] : '😃'}
                </button>
                {emojiPickerKey === 'title' && (
                  <EmojiPicker onSelect={(emoji) => insertEmoji(emoji, 'title')} onClose={() => setEmojiPickerKey(null)} />
                )}
                <input 
                  type="text" 
                  className="landings-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={(e) => saveSettings('landing_title', e.target.value)}
                  maxLength={60}
                />
                <span className="landings-input-counter">{title.length}/60</span>
              </div>
              <button 
                onClick={() => saveSettings('landing_title', title)}
                style={{ background: saving === 'landing_title' ? '#059669' : '#10b981', color: 'white', border: 'none', padding: '0 16px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', transition: 'background 0.2s' }}
              >
                {saving === 'landing_title' ? '¡Guardado!' : 'Guardar'}
              </button>
            </div>
          </div>

          <div className="landings-input-group">
            <label>Descripción adicional</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
              <div className="landings-input-wrapper" style={{ flex: 1 }}>
                <textarea 
                  className="landings-input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  onBlur={(e) => saveSettings('landing_description', e.target.value)}
                  maxLength={160}
                />
                <span className="landings-input-counter" style={{alignSelf: 'flex-end'}}>{description.length}/160</span>
              </div>
              <button 
                onClick={() => saveSettings('landing_description', description)}
                style={{ background: saving === 'landing_description' ? '#059669' : '#10b981', color: 'white', border: 'none', padding: '0 16px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', height: '42px', transition: 'background 0.2s' }}
              >
                {saving === 'landing_description' ? '¡Guardado!' : 'Guardar'}
              </button>
            </div>
          </div>
          
          <div className="landings-auto-schedule-row" style={{ marginTop: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', backgroundColor: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
            <span style={{ fontSize: '14px', fontWeight: '500', color: '#111827' }}>Habilitar apertura y cierre automático</span>
            <label className="landings-switch">
              <input type="checkbox" checked={autoSchedule} onChange={(e) => {
                const val = e.target.checked;
                setAutoSchedule(val);
                saveSettings('auto_schedule', String(val));
              }} />
              <span className="landings-switch-slider"></span>
            </label>
          </div>

          <div style={{ marginTop: '24px', paddingTop: '24px', borderTop: '1px solid #e5e7eb' }}>
            <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', color: '#111827' }}>Horario de Atención</h3>
            
            <div style={{ display: 'flex', gap: '16px', marginBottom: '20px' }}>
              <div style={{ flex: 1 }}>
                <span style={{ display: 'block', fontSize: '13px', color: '#374151', marginBottom: '6px' }}>Hora de apertura</span>
                <div className="landings-input-wrapper">
                  <input 
                    type="time" 
                    className="landings-input"
                    value={openingTime}
                    onChange={(e) => setOpeningTime(e.target.value)}
                    onBlur={(e) => saveSettings('opening_time', e.target.value)}
                  />
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <span style={{ display: 'block', fontSize: '13px', color: '#374151', marginBottom: '6px' }}>Hora de cierre</span>
                <div className="landings-input-wrapper">
                  <input 
                    type="time" 
                    className="landings-input"
                    value={closingTime}
                    onChange={(e) => setClosingTime(e.target.value)}
                    onBlur={(e) => saveSettings('closing_time', e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', backgroundColor: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
              <div>
                <span style={{ display: 'block', fontSize: '14px', fontWeight: '500', color: '#111827' }}>Aceptar pedidos para después de abrir el restaurante</span>
                <span style={{ display: 'block', fontSize: '12px', color: '#6b7280', marginTop: '2px' }}>Si tu menú está cerrado, los clientes podrán pedir para la hora de apertura.</span>
              </div>
              <label className="landings-switch">
                <input 
                  type="checkbox" 
                  checked={acceptFutureOrders} 
                  onChange={(e) => {
                    const val = e.target.checked;
                    setAcceptFutureOrders(val);
                    saveSettings('accept_future_orders', String(val));
                  }} 
                />
                <span className="landings-switch-slider"></span>
              </label>
            </div>
          </div>
        </div>

        {/* BOTONES */}
        <div className="landings-card">
          <h2 className="landings-page__section-title">Botones ({buttons.length})</h2>
          
          <div className="landings-buttons-list">
            {buttons.map(btn => (
              <div key={btn.id} className="landings-btn-card">
                <div className="landings-btn-card__drag">
                  <GripVertical size={20} />
                </div>
                <div className="landings-btn-card__content">
                  
                  <div className="landings-btn-card__row">
                    <div className="landings-btn-card__col">
                      <div className="landings-input-group" style={{marginTop: 0, marginBottom: btn.type === 'link' ? 16 : 0}}>
                        <label>{btn.type === 'whatsapp' ? 'Nombre del botón WhatsApp' : btn.type === 'survey' ? 'Nombre del botón enlace' : 'Nombre del botón'}</label>
                        <div className="landings-input-wrapper">
                          <button 
                            className="landings-input-emoji-btn" 
                            style={{color: '#6b7280', fontSize: '18px'}}
                            onClick={() => setEmojiPickerKey(emojiPickerKey === `btn-${btn.id}` ? null : `btn-${btn.id}`)}
                          >
                            ☺
                          </button>
                          {emojiPickerKey === `btn-${btn.id}` && (
                            <EmojiPicker onSelect={(emoji) => insertEmoji(emoji, 'button', btn.id)} onClose={() => setEmojiPickerKey(null)} />
                          )}
                          <input 
                            type="text" 
                            className="landings-input"
                            value={btn.name}
                            onChange={(e) => setButtons(buttons.map(b => b.id === btn.id ? { ...b, name: e.target.value } : b))}
                            maxLength={60}
                          />
                          <span className="landings-input-counter">{btn.name.length}/60</span>
                        </div>
                      </div>

                      {btn.type === 'link' && (
                        <div className="landings-input-group" style={{margin: 0}}>
                          <label>Enlace a donde lleva</label>
                          <div className="landings-input-wrapper" style={{background: '#f9fafb'}}>
                            <input 
                              type="text" 
                              className="landings-input"
                              value={btn.url}
                              disabled
                              style={{color: '#9ca3af'}}
                            />
                          </div>
                        </div>
                      )}

                      {btn.type === 'whatsapp' && (
                        <div className="landings-btn-card__row" style={{marginTop: 16}}>
                          <div className="landings-input-group" style={{margin: 0, width: '80px'}}>
                            <label>País</label>
                            <div className="landings-input-wrapper">
                              <span style={{padding: '12px', fontSize: '18px'}}>🇲🇽</span>
                            </div>
                          </div>
                          <div className="landings-input-group" style={{margin: 0, flex: 1}}>
                            <label>Número de WhatsApp</label>
                            {isEditingWhatsapp ? (
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <div className="landings-input-wrapper" style={{ flex: 1 }}>
                                  <input 
                                    type="text" 
                                    className="landings-input"
                                    value={whatsappPhone}
                                    onChange={(e) => setWhatsappPhone(e.target.value)}
                                  />
                                </div>
                                <button 
                                  onClick={() => {
                                    saveSettings('whatsapp_phone', whatsappPhone);
                                    setIsEditingWhatsapp(false);
                                  }}
                                  style={{ background: '#10b981', color: 'white', border: 'none', padding: '0 16px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}
                                >
                                  Guardar
                                </button>
                              </div>
                            ) : (
                              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                <div className="landings-input-wrapper" style={{ flex: 1, background: '#f9fafb', padding: '12px', color: '#374151', border: '1px solid #e5e7eb' }}>
                                  +52 {whatsappPhone || 'No configurado'}
                                </div>
                                <button 
                                  onClick={() => setIsEditingWhatsapp(true)}
                                  style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'transparent', border: '1px solid #e2e8f0', color: '#3b82f6', padding: '8px 16px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}
                                >
                                  <Edit2 size={16} /> Editar
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {!btn.isMandatory && (
                      <div className="landings-btn-card__actions">
                        <label className="landings-switch">
                          <input 
                            type="checkbox" 
                            checked={btn.active} 
                            onChange={(e) => setButtons(buttons.map(b => b.id === btn.id ? { ...b, active: e.target.checked } : b))} 
                          />
                          <span className="landings-switch-slider"></span>
                        </label>
                        <button 
                          className="landings-btn-card__delete"
                          onClick={() => setButtons(buttons.filter(b => b.id !== btn.id))}
                        >
                          <Trash2 size={20} />
                        </button>
                      </div>
                    )}
                  </div>

                </div>
              </div>
            ))}
          </div>

          <div className="landings-add-buttons">
            <button className="landings-add-btn">
              <Plus size={16} /> Whatsapp
            </button>
            <button className="landings-add-btn">
              <Plus size={16} /> Enlace externo
            </button>
            <button className="landings-add-btn">
              <Plus size={16} /> PDF
            </button>
            <button className="landings-add-btn">
              <Plus size={16} /> WiFi
            </button>
          </div>
        </div>

        {/* GALERÍA */}
        <div className="landings-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h2 className="landings-page__section-title" style={{ margin: 0 }}>Galería</h2>
            <label className="landings-switch">
              <input 
                type="checkbox" 
                checked={galleryActive} 
                onChange={(e) => {
                  setGalleryActive(e.target.checked);
                  saveSettings('landing_show_gallery', String(e.target.checked));
                }} 
              />
              <span className="landings-switch-slider"></span>
            </label>
          </div>
          
          <div className="landings-input-wrapper" style={{ marginBottom: '16px' }}>
            <input 
              type="text" 
              className="landings-input"
              value={galleryTitle}
              onChange={(e) => setGalleryTitle(e.target.value)}
              onBlur={(e) => saveSettings('landing_gallery_title', e.target.value)}
              placeholder="Título de la sección"
            />
          </div>

          <div style={{ background: '#eff6ff', color: '#1e40af', padding: '12px 16px', borderRadius: '8px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '24px', border: '1px solid #bfdbfe' }}>
            <InfoIcon />
            Formatos de imagen aceptados: PNG, JPG. Tamaño máximo del archivo: 10 MB. Tu web mostrará únicamente las fotos cargadas, sin espacios vacíos.
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>
            {galleryImages.map((imgUrl, idx) => (
              <div key={idx} style={{ position: 'relative', width: '120px', height: '120px', borderRadius: '12px', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
                <img src={imgUrl} alt="Gallery item" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                <button 
                  onClick={() => removeImage(idx)}
                  style={{ position: 'absolute', bottom: '8px', left: '8px', width: '24px', height: '24px', background: '#ef4444', color: 'white', border: 'none', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '14px' }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}

            <label style={{ width: '120px', height: '120px', borderRadius: '12px', border: '2px dashed #cbd5e1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#64748b', background: '#f8fafc', transition: 'all 0.2s' }}>
              <Plus size={24} style={{ marginBottom: '4px' }} />
              <span style={{ fontSize: '12px', fontWeight: '500' }}>Subir foto</span>
              <input type="file" accept="image/png, image/jpeg" style={{ display: 'none' }} onChange={handleImageUpload} />
            </label>
          </div>
        </div>

      </div>
    </div>
  );
}

// Helper small Info Icon
function InfoIcon() {
  return (
    <div style={{
      width: 16, height: 16, borderRadius: '50%', border: '1px solid currentColor', 
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, cursor: 'help'
    }}>
      i
    </div>
  );
}
