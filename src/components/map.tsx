'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { Map as LMap, Marker } from 'leaflet';
export type Pin = { id: string; lat: number; lon: number; text: string; label: string };
type Props = {
  center: { lat: number; lon: number };
  county?: string;
  zoom?: number;
  pins?: Pin[];
  active?: string | null;
  onPick?: (id: string) => void;
  circleKm?: number;
  /** Pe telefon, cartela anunțului ales stă jos, deci punctul se mută deasupra ei. */
  cardBelow?: boolean;
  className?: string;
};
/** Hartă proprie din limite administrative servite local; nicio poziție nu ajunge la un furnizor extern. */
export default function ZoneMap({ center, county, zoom = 12, pins = [], active, onPick, circleKm, cardBelow, className = '' }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const marks = useRef(new Map<string, Marker>());
  const pick = useRef(onPick);
  const pinKey = JSON.stringify(pins);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);
  useEffect(() => {
    let dead = false;
    const store = marks.current;
    (async () => {
      const L = (await import('leaflet')).default;
      if (dead || !box.current) return;
      const m = L.map(box.current, {
        scrollWheelZoom: false,
        minZoom: 6,
        maxZoom: 15,
        zoomSnap: 0.5,
        attributionControl: true,
        zoomControl: false,
        // fără animații care ar continua după închiderea hărții
        zoomAnimation: false,
        fadeAnimation: false,
        markerZoomAnimation: false,
      }).setView([center.lat, center.lon], zoom);
      map.current = m;
      L.control.zoom({ zoomInTitle: 'Apropie', zoomOutTitle: 'Depărtează' }).addTo(m);
      m.attributionControl.setPrefix(false);
      m.attributionControl.addAttribution(
        'Limite © ANCPI, puncte © <a href="https://www.openstreetmap.org/copyright" rel="noreferrer">OpenStreetMap</a>',
      );
      const load = async (f: string) => {
        try {
          const r = await fetch(`/geo/${f}.json`);
          return r.ok ? await r.json() : null;
        } catch {
          return null;
        }
      };
      const [j, u] = await Promise.all([load('judete'), county ? load(`uat-${county}`) : null]);
      if (dead) return;
      if (j) L.geoJSON(j, { interactive: false, style: { color: '#a9b8dc', weight: 1.5, fillColor: '#fff', fillOpacity: 1 } }).addTo(m);
      if (u)
        L.geoJSON(u, {
          interactive: false,
          style: { color: '#bac6e2', weight: 1, fillColor: '#f8faff', fillOpacity: 1 },
          onEachFeature: (f, l) => {
            if (county === 'B')
              l.bindTooltip(f.properties.n, {
                permanent: true,
                direction: 'center',
                className: '!border-0 !bg-transparent !shadow-none !text-soft before:!hidden',
              });
          },
        }).addTo(m);
      if (circleKm)
        L.circle([center.lat, center.lon], { radius: circleKm * 1000, color: '#2446a8', weight: 2, fillOpacity: 0.12, interactive: false }).addTo(m);
      const list: Pin[] = JSON.parse(pinKey);
      for (const p of list) {
        const el = L.marker([p.lat, p.lon], {
          title: p.label,
          alt: p.label,
          keyboard: true,
          icon: L.divIcon({ className: 'map-pin', html: '', iconAnchor: [24, 14] }),
        }).addTo(m);
        el.getElement()!.textContent = p.text;
        el.on('click', () => {
          if (cardBelow) {
            // eticheta poate fi coborâtă față de punct, deci se centrează eticheta, în treimea de sus
            const e = el.getElement()!.getBoundingClientRect(),
              r = box.current!.getBoundingClientRect();
            m.panBy([e.x + e.width / 2 - r.x - r.width / 2, e.y + e.height / 2 - r.y - r.height * 0.3], { animate: false });
          }
          pick.current?.(p.id);
        });
        store.set(p.id, el);
      }
      // Etichetele care s-ar suprapune coboară una sub alta, ca fiecare să poată fi atinsă.
      const spread = () => {
        const put: DOMRect[] = [];
        for (const k of store.values()) {
          const e = k.getElement();
          if (!e) continue;
          e.style.marginTop = '-14px';
          let r = e.getBoundingClientRect();
          for (let i = 0, d = 0; i < 60; i++) {
            const hit = put.find((o) => r.left < o.right + 4 && r.right > o.left - 4 && r.top < o.bottom + 4 && r.bottom > o.top - 4);
            if (!hit) break;
            d += hit.bottom + 5 - r.top;
            e.style.marginTop = `${d - 14}px`;
            r = e.getBoundingClientRect();
          }
          put.push(r);
        }
      };
      m.on('zoomend', spread);
      setTimeout(() => !dead && spread(), 60);
      document.fonts.ready.then(() => !dead && spread());
      if (list.length > 1)
        m.fitBounds(L.latLngBounds(list.map((p) => [p.lat, p.lon] as [number, number])).pad(0.15), { maxZoom: 13.5, animate: false });
    })();
    return () => {
      dead = true;
      map.current?.remove();
      map.current = null;
      store.clear();
    };
  }, [center.lat, center.lon, county, zoom, circleKm, cardBelow, pinKey]);
  useEffect(() => {
    marks.current.forEach((m, id) => {
      m.getElement()?.classList.toggle('on', id === active);
      m.setZIndexOffset(id === active ? 1000 : 0);
    });
  }, [active, pinKey]);
  return <div ref={box} role="region" aria-label="Hartă cu zone aproximative" className={className} />;
}
