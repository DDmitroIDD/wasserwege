// Access points module: loads and renders official launch/exit points.
// User-submitted points go to Supabase for moderator approval.
// Approved user points are stored in access_points table and shown on the map too.
// Photos live in the PRIVATE point-photos bucket; only the object path (photo_path) is stored in the DB.
// The admin panel reads photos via short-lived signed URLs (anon can only INSERT into the bucket).
// Модуль точек доступа: загружает официальные точки и одобренные пользовательские, заявки идут в Supabase.

import { t } from './i18n.js';
import { getSupabaseClient } from './supabaseClient.js';

const POINT_COLOR = 'green';
const MAX_NAME_LENGTH = 60;
const MAX_PHOTO_SIZE = 3 * 1024 * 1024;
const MAX_PHOTO_DIMENSION = 1600;
const ALLOWED_PHOTO_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

// Module-level state
let pointsLayer = null;
let officialData = null;
let approvedUserPoints = [];
let map = null;
let addModeActive = false;
let pendingLatLng = null;

// Build colored circular marker icon.
function createIcon(isUserPoint) {
  const border = isUserPoint ? '2px dashed #333' : '2px solid white';
  return L.divIcon({
    className: 'access-point-icon',
    html: `<div style="background:${POINT_COLOR};width:14px;height:14px;border-radius:50%;border:${border};box-shadow:0 0 3px rgba(0,0,0,.5);"></div>`,
    iconSize: [14, 14]
  });
}

// Redraw all official + approved user markers on the map.
function renderAllPoints() {
  if (!map) return;
  if (pointsLayer) {
    map.removeLayer(pointsLayer);
  }
  pointsLayer = L.layerGroup();
  const official = (officialData && officialData.points) || [];
  official.forEach((point) => {
    L.marker([point.lat, point.lng], { icon: createIcon(false) })
      .bindPopup(buildPopupContent(point, false))
      .addTo(pointsLayer);
  });
  approvedUserPoints.forEach((point) => {
    L.marker([point.lat, point.lng], { icon: createIcon(true) })
      .bindPopup(buildPopupContent(point, true))
      .addTo(pointsLayer);
  });
  pointsLayer.addTo(map);
}

// Build popup DOM content.
function buildPopupContent(point, isUserPoint) {
  const container = document.createElement('div');
  const title = document.createElement('b');
  title.textContent = point.name;
  container.appendChild(title);
  container.appendChild(document.createElement('br'));
  const typeLabel = document.createElement('span');
  typeLabel.textContent = t('point');
  container.appendChild(typeLabel);
  if (isUserPoint) {
    container.appendChild(document.createElement('br'));
    const badge = document.createElement('small');
    badge.textContent = t('userAdded');
    container.appendChild(badge);
  }
  return container;
}

// Handle map click when add mode is active.
function handleMapClick(e) {
  if (!addModeActive) return;
  pendingLatLng = e.latlng;
  openAddPointModal(e.latlng);
}

// Open the add-point modal (defined in index.html).
function openAddPointModal(latlng) {
  const modal = document.getElementById('add-point-modal');
  const nameInput = document.getElementById('add-point-name-input');
  const photoInput = document.getElementById('add-point-photo-input');
  if (!modal) return;
  nameInput.value = '';
  if (photoInput) photoInput.value = '';
  modal.hidden = false;

  document.getElementById('add-point-save-btn').onclick = async () => {
    const name = nameInput.value.trim();
    if (!name) return;
    const photoFile = photoInput ? photoInput.files[0] : null;
    modal.hidden = true;
    setAddMode(false);
    await submitPointForModeration(name, latlng.lat, latlng.lng, photoFile);
  };

  document.getElementById('add-point-cancel-btn').onclick = () => {
    modal.hidden = true;
    setAddMode(false);
  };
}

// Re-encode an image via canvas (max 1600px, quality 0.8) to strip EXIF metadata and polyglots.
async function reencodePhoto(file) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, MAX_PHOTO_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, file.type, 0.8));
    if (!blob) throw new Error('Failed to encode image');
    return blob;
  } finally {
    bitmap.close();
  }
}

// Submit a new point to Supabase submitted_points table.
// Optionally validates, re-encodes, and uploads a photo to the private point-photos bucket,
// storing only its UUID object path (photo_path).
async function submitPointForModeration(name, lat, lng, photoFile) {
  if (!name || name.length > MAX_NAME_LENGTH) {
    window.alert(t('submitError'));
    return;
  }
  const supabase = getSupabaseClient();
  if (!supabase) {
    window.alert(t('submitError'));
    return;
  }
  try {
    let photoPath = null;
    if (photoFile) {
      const ext = ALLOWED_PHOTO_TYPES[photoFile.type];
      if (!ext) {
        window.alert(t('fileWrongType'));
        return;
      }
      if (photoFile.size > MAX_PHOTO_SIZE) {
        window.alert(t('fileTooLarge'));
        return;
      }
      let processedBlob;
      try {
        processedBlob = await reencodePhoto(photoFile);
      } catch (imgErr) {
        console.error('Photo processing error:', imgErr);
        window.alert(t('fileProcessingError'));
        return;
      }
      const fileName = `${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('point-photos')
        .upload(fileName, processedBlob, { upsert: false, contentType: photoFile.type });
      if (uploadError) {
        console.error('Photo upload error:', uploadError);
        window.alert(t('submitError'));
        return;
      }
      photoPath = fileName;
    }
    const { error: insertError } = await supabase
      .from('submitted_points')
      .insert([{ name, lat, lng, photo_path: photoPath, status: 'pending' }]);
    if (insertError) {
      console.error('Insert error:', insertError);
      window.alert(t('submitError'));
    } else {
      window.alert(t('submitted'));
    }
  } catch (err) {
    console.error('submitPointForModeration error:', err);
    window.alert(t('submitError'));
  }
}

// Toggle "add point" mode on/off.
export function setAddMode(active) {
  addModeActive = active;
  if (!map) return;
  const container = map.getContainer();
  container.style.cursor = active ? 'crosshair' : '';
  window.dispatchEvent(new CustomEvent('addmode:changed', { detail: { active } }));
}

export function isAddModeActive() {
  return addModeActive;
}

// Load approved user-submitted points from Supabase access_points table.
async function loadApprovedUserPoints() {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  try {
    const { data, error } = await supabase.from('access_points').select('*');
    if (error) {
      console.error('Failed to load approved user points:', error);
      return [];
    }
    return data || [];
  } catch (err) {
    console.error('loadApprovedUserPoints error:', err);
    return [];
  }
}

// Entry point: load official points + approved user points and wire up map click handler.
export async function loadAccessPoints(leafletMap) {
  map = leafletMap;
  try {
    if (!officialData) {
      const response = await fetch('data/access-points.json');
      officialData = await response.json();
    }
    approvedUserPoints = await loadApprovedUserPoints();
    renderAllPoints();
    map.on('click', handleMapClick);
  } catch (err) {
    console.error('Failed to load access points:', err);
  }
}
