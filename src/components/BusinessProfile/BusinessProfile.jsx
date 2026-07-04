import { Camera, Search, Star, SlidersHorizontal } from 'lucide-react';
import './BusinessProfile.css';

export default function BusinessProfile() {
  return (
    <div className="business-profile">
      <div className="business-profile__banner">
        <div className="business-profile__banner-overlay" />
        <button className="business-profile__banner-camera">
          <Camera size={18} />
        </button>
      </div>

      <div className="business-profile__info">
        <div className="business-profile__logo-wrap">
          <div className="business-profile__logo">
            <span className="business-profile__logo-emoji">🍣</span>
          </div>
          <button className="business-profile__logo-camera">
            <Camera size={12} />
          </button>
        </div>

        <div className="business-profile__details">
          <span className="business-profile__label">Negocio</span>
          <div className="business-profile__name-row">
            <h1 className="business-profile__name">SushiMathi Asian Kitchen</h1>
            <span className="business-profile__counter">24/45</span>
          </div>
        </div>

        <div className="business-profile__actions">
          <button className="business-profile__action-btn business-profile__action-btn--outlined">
            <SlidersHorizontal size={16} />
            <span>Menú PDV</span>
          </button>
          <button className="business-profile__action-btn business-profile__action-btn--icon">
            <Search size={18} />
          </button>
          <button className="business-profile__action-btn business-profile__action-btn--icon">
            <Star size={18} />
          </button>
          <label className="business-profile__toggle">
            <input type="checkbox" defaultChecked />
            <span className="business-profile__toggle-slider" />
          </label>
        </div>
      </div>
    </div>
  );
}
