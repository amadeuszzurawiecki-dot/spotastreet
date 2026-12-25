import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useUserProfile from '../hooks/useUserProfile';
import TopNav from './Navigation/TopNav';
import './GameVariantSelect.css';

function GameVariantSelect({ gameTitle, gameIcon, onSelectVariant, onBack }) {
  const navigate = useNavigate();
  const user = useUserProfile();
  const [selectedMainOption, setSelectedMainOption] = useState(null); // null | 'training' | 'ai'
  const [rounds, setRounds] = useState(10);
  const [timeLimit, setTimeLimit] = useState(15);
  const isSatellite = user.mapStyle === 'satellite';

  const handleSelectMapStyle = (nextStyle) => {
    if (nextStyle === (isSatellite ? 'satellite' : 'classic')) return;
    user.updateProfile({ mapStyle: nextStyle === 'satellite' ? 'satellite' : 'mono-dark' });
  };

  const renderMapStylePicker = (compact = false) => (
    <div className={`map-style-picker ${compact ? 'map-style-picker--compact' : ''}`}>
      <span className="map-style-picker__label">Widok mapy</span>
      <div className="map-style-picker__options" role="radiogroup" aria-label="Widok mapy">
        <button
          type="button"
          role="radio"
          aria-checked={!isSatellite}
          className={`map-style-picker__btn ${!isSatellite ? 'map-style-picker__btn--active' : ''}`}
          onClick={() => handleSelectMapStyle('classic')}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
            <line x1="9" y1="3" x2="9" y2="18" />
            <line x1="15" y1="6" x2="15" y2="21" />
          </svg>
          Klasyczna
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={isSatellite}
          className={`map-style-picker__btn ${isSatellite ? 'map-style-picker__btn--active' : ''}`}
          onClick={() => handleSelectMapStyle('satellite')}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M3.6 9h16.8" />
            <path d="M3.6 15h16.8" />
            <path d="M12 3a13.5 13.5 0 0 1 0 18" />
            <path d="M12 3a13.5 13.5 0 0 0 0 18" />
          </svg>
          Satelitarna
        </button>
      </div>
    </div>
  );

  const modeInfo = {
    pin: {
      icon: '/icons/umiesc.svg',
      title: 'Wskaż ulicę',
      description: 'Umieść pinezkę nad tą ulicą',
    },
    scan: {
      icon: '/icons/nazwij.svg',
      title: 'Nazwij ulicę',
      description: 'Nazwij podświetloną ulicę',
    },
    target: {
      icon: '/icons/flag.svg',
      title: gameTitle,
      description: 'Znajdź wskazane miejsce na mapie',
    },
  }[gameIcon] || {
    icon: '/icons/play.svg',
    title: gameTitle,
    description: 'Wybierz wariant rozgrywki',
  };

  const handleStartTraining = () => {
    onSelectVariant({
      variant: 'training',
      rounds: Number(rounds),
      timeLimit: Number(timeLimit)
    });
  };

  const handleStartAi = () => {
    onSelectVariant({
      variant: 'ai',
      rounds: 10, // AI matches standard 10 rounds
      timeLimit: 15 // standard time
    });
  };

  const handleStartMultiplayer = () => {
    if (!user.isPremium) {
      if (window.confirm("Pojedynek 1v1 na żywo jest dostępny tylko dla użytkowników Premium. Czy chcesz przejść do profilu, aby aktywować Premium?")) {
        navigate('/profile');
      }
      return;
    }
    onSelectVariant({ variant: 'multiplayer' });
  };

  if (selectedMainOption === 'training') {
    return (
      <>
        <TopNav />
        <div className="variant-select-container animate-fade-in">
          <div className="variant-select-glow" />
        
        <header className="variant-select-header">
          <div className="variant-select-header__badge">KONFIGURATOR ROZGRYWKI</div>
          <h1 className="variant-select-header__title text-display">
            TRYB TRENINGOWY
          </h1>
          <p className="variant-select-header__subtitle">
            Dostosuj parametry sesji treningowej. Twoje punkty nie wpływają na bilans pojedynków.
          </p>
        </header>

        <div className="config-form glass-card animate-scale-in">
          <div className="config-group">
            <label className="config-label">Liczba rund: <span className="config-val">{rounds}</span></label>
            <div className="config-options">
              {[5, 8, 10, 15, 20].map((r) => (
                <button 
                  key={r} 
                  type="button" 
                  className={`config-opt-btn ${rounds === r ? 'config-opt-btn--active' : ''}`}
                  onClick={() => setRounds(r)}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="config-group" style={{ marginTop: '20px' }}>
            <label className="config-label">Czas na rundę: <span className="config-val">{timeLimit}s</span></label>
            <div className="config-options">
              {[5, 10, 15, 20, 30].map((t) => (
                <button 
                  key={t} 
                  type="button" 
                  className={`config-opt-btn ${timeLimit === t ? 'config-opt-btn--active' : ''}`}
                  onClick={() => setTimeLimit(t)}
                >
                  {t}s
                </button>
              ))}
            </div>
          </div>

          {renderMapStylePicker(true)}

        <button type="button" className="btn-primary start-btn" onClick={handleStartTraining} style={{ marginTop: '30px', width: '100%' }}>
          Uruchom trening
        </button>
        </div>

        <button type="button" className="btn-secondary back-btn-variant" onClick={() => setSelectedMainOption(null)}>
          Wróć do wariantów
        </button>
        </div>
      </>
    );
  }

  return (
    <>
      <TopNav />
      <div className="variant-select-container animate-fade-in">
        <div className="variant-select-glow" />

        <h1 className="variant-select-header__title text-display">
          WYBIERZ WARIANT GRY
        </h1>

      <header className="variant-select-header">
        <div className="mode-card mode-card--static variant-select-header__mode-card">
          <span className="mode-card__icon-wrap" aria-hidden="true">
            <span className="svg-icon mode-card__svg" style={{ '--icon': `url(${modeInfo.icon})` }} />
          </span>
          <div className="mode-card__content">
            <h3 className="mode-card__title">{modeInfo.title}</h3>
            <p className="mode-card__desc">{modeInfo.description}</p>
          </div>
        </div>

        <div className="variant-grid animate-scale-in">
          {/* Trening */}
          <button type="button" className="variant-card" onClick={() => setSelectedMainOption('training')}>
            <span className="variant-card__icon svg-icon" style={{ '--icon': 'url(/icons/trening.svg)' }} aria-hidden="true" />
            <span>
              <h3 className="variant-card__title">Trening</h3>
              <p className="variant-card__desc">Ustaw i ćwicz</p>
            </span>
          </button>

          {/* Walka z AI */}
          <button type="button" className="variant-card" onClick={handleStartAi}>
            <span className="variant-card__icon svg-icon" style={{ '--icon': 'url(/icons/funny.svg)' }} aria-hidden="true" />
            <span>
              <h3 className="variant-card__title">Walka z AI</h3>
              <p className="variant-card__desc">Pokonaj bota</p>
            </span>
          </button>

          {/* Pojedynek */}
          <button 
            type="button"
            className="variant-card" 
            onClick={handleStartMultiplayer}
          >
            <span className="variant-card__icon svg-icon" style={{ '--icon': 'url(/icons/pojedynek.svg)' }} aria-hidden="true" />
            <span>
              <h3 className="variant-card__title">Pojedynek</h3>
              <p className="variant-card__desc">Rywalizacja 1v1 online</p>
            </span>
            {!user.isPremium && <div className="variant-card__lock-badge">PREMIUM</div>}
          </button>
        </div>

        {renderMapStylePicker(false)}
      </header>

      <button type="button" className="btn-secondary back-btn-variant" onClick={onBack}>
        Wróć do menu
      </button>
      </div>
    </>
  );
}

export default GameVariantSelect;
