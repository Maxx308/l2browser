// ========================================================
//  СИСТЕМЫ: СТАРШИНА (NPC)
//  Клик по карточке в городе → открывает диалог.
// ========================================================
function openElder() {
  if (state.player.currentLocation !== 'town') return;

  if (typeof cancelWaitingForResume === 'function') {
    cancelWaitingForResume('открыт старшина');
  }

  if (fallElderCall()) return;   // с 20 уровня — зов на Собрание (js/systems/underwood-fall.js)

  openDialogue('elder');
}

// --------------------------------------------------------
//  ХЕЛПЕР: ОТКРЫТО ЛИ КАКОЕ-ТО ОКНО
// --------------------------------------------------------
function isAnyOverlayOpen() {
  const selectors = [
    '.overlay-base.active',      // торговец, кузница, наставник, гильдия, таверна
    '.cheat-overlay.active',     // чит-меню
    '.settings-overlay.active',  // настройки
    '.dialogue-overlay.active',  // диалог
    '#ilgrad-forge-dialog[open]', // выбор в кузнице Ильграда
    '#winter-dialog[open]',       // Дед Мороз и слоты костюма
    '.battle-overlay.active',    // бой
    '.travel-overlay.active',    // переход
    '.slot-picker.active',       // модалка выбора расходников
    '.soon-overlay.active',      // «Скоро»
    '.screen-overlay.active',    // экран старта / создания
  ];
  for (const sel of selectors) {
    if (document.querySelector(sel)) return true;
  }
  return false;
}
