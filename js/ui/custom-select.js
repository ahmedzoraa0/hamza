/**
 * Hamza's own dropdown picker.
 *
 * Replaces the operating-system <select> popup (the grey Android radio dialog, the white desktop list)
 * with a themed sheet that follows the active theme, language direction and touch-target rules.
 * It works with every existing <select>: the real element stays in the DOM, keeps its value and still
 * fires `input` / `change`, so no feature code has to change. Add `data-native` to opt a select out.
 */

let openState = null;

function selectLabel(select) {
  const aria = select.getAttribute('aria-label');
  if (aria) return aria;
  if (select.id) {
    const lbl = select.labels?.[0];
    if (lbl && lbl.textContent.trim()) return lbl.textContent.trim();
  }
  const row = select.closest('.settings-row, .p3-row, .setting-row');
  if (row) {
    const named = row.querySelector('.settings-label, .settings-title, .p3-label, label');
    if (named && !named.contains(select) && named.textContent.trim()) return named.textContent.trim();
  }
  return '';
}

export function closeCustomSelect() {
  if (!openState) return false;
  const { backdrop, select, onKey } = openState;
  openState = null;
  select.ownerDocument.removeEventListener('keydown', onKey, true);
  backdrop.remove();
  try {
    select.focus({ preventScroll: true });
  } catch {
    /* focus is best effort */
  }
  return true;
}

export function openCustomSelect(select) {
  if (!select || select.disabled || select.multiple || select.size > 1) return false;
  closeCustomSelect();
  const doc = select.ownerDocument;

  const backdrop = doc.createElement('div');
  backdrop.className = 'hamza-select-backdrop';
  const sheet = doc.createElement('div');
  sheet.className = 'hamza-select-sheet';
  sheet.setAttribute('role', 'listbox');

  const handle = doc.createElement('div');
  handle.className = 'hamza-select-handle';
  sheet.appendChild(handle);

  const title = selectLabel(select);
  if (title) {
    const head = doc.createElement('div');
    head.className = 'hamza-select-title';
    head.textContent = title;
    sheet.appendChild(head);
  }

  const list = doc.createElement('div');
  list.className = 'hamza-select-list';
  let selectedBtn = null;

  const addOption = (opt, parent) => {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'hamza-select-option';
    btn.setAttribute('role', 'option');
    const label = doc.createElement('span');
    label.className = 'hamza-select-option-label';
    label.textContent = opt.textContent;
    const mark = doc.createElement('span');
    mark.className = 'hamza-select-mark';
    mark.setAttribute('aria-hidden', 'true');
    btn.append(label, mark);
    const isSelected = opt.index === select.selectedIndex;
    if (isSelected) {
      btn.classList.add('is-selected');
      btn.setAttribute('aria-selected', 'true');
      selectedBtn = btn;
    }
    if (opt.disabled) {
      btn.disabled = true;
    } else {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const changed = select.selectedIndex !== opt.index;
        select.selectedIndex = opt.index;
        closeCustomSelect();
        if (changed) {
          select.dispatchEvent(new Event('input', { bubbles: true }));
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    }
    parent.appendChild(btn);
  };

  for (const child of Array.from(select.children)) {
    if (child.tagName === 'OPTGROUP') {
      const g = doc.createElement('div');
      g.className = 'hamza-select-group';
      g.textContent = child.label || '';
      list.appendChild(g);
      for (const opt of Array.from(child.children)) {
        if (opt.tagName === 'OPTION') addOption(opt, list);
      }
    } else if (child.tagName === 'OPTION') {
      addOption(child, list);
    }
  }
  sheet.appendChild(list);
  backdrop.appendChild(sheet);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeCustomSelect();
  });
  const onKey = (e) => {
    const options = Array.from(list.querySelectorAll('button:not(:disabled)'));
    if (options.length && ['Tab','ArrowDown','ArrowUp','Home','End'].includes(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      const current = options.indexOf(doc.activeElement);
      const step = e.key === 'ArrowUp' || e.shiftKey ? -1 : 1;
      const index = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : (current + step + options.length) % options.length;
      options[index].focus();
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeCustomSelect();
    }
  };
  doc.addEventListener('keydown', onKey, true);

  (doc.body || doc.documentElement).appendChild(backdrop);
  openState = { backdrop, select, onKey };
  (selectedBtn && !selectedBtn.disabled ? selectedBtn : list.querySelector('button:not(:disabled)'))?.focus();
  if (selectedBtn && typeof selectedBtn.scrollIntoView === 'function') {
    selectedBtn.scrollIntoView({ block: 'center' });
  }
  return true;
}

function eligible(target) {
  const select = target && typeof target.closest === 'function' ? target.closest('select') : null;
  if (!select || select.hasAttribute('data-native')) return null;
  if (select.disabled || select.multiple || select.size > 1) return null;
  return select;
}

export function initCustomSelect(doc = document, win = window) {
  // Block the OS picker before it opens, open ours on the click that follows.
  doc.addEventListener(
    'mousedown',
    (e) => {
      if (eligible(e.target)) e.preventDefault();
    },
    true
  );
  doc.addEventListener(
    'click',
    (e) => {
      const select = eligible(e.target);
      if (!select) return;
      e.preventDefault();
      e.stopPropagation();
      openCustomSelect(select);
    },
    true
  );
  doc.addEventListener(
    'keydown',
    (e) => {
      const select = eligible(e.target);
      if (!select || openState) return;
      if (e.key === 'Enter' || e.key === ' ' || (e.altKey && e.key === 'ArrowDown')) {
        e.preventDefault();
        openCustomSelect(select);
      }
    },
    true
  );
  win.__hamzaCloseCustomSelect = closeCustomSelect;
}
