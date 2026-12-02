import React, { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';

export interface MapPickerHandle {
  moveTo: (lat: number, lon: number) => void;
}

interface Props {
  lat: number;
  lon: number;
  onPick: (lat: number, lon: number) => void;
  height?: number;
}

// Leaflet + OpenStreetMap tiles inside a WebView. Free, no API key and no billing account.
function buildHtml(lat: number, lon: number): string {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0"/>
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#map{height:100%;margin:0}</style></head><body><div id="map"></div><script>
var map=L.map('map').setView([${lat},${lon}],15);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap contributors'}).addTo(map);
var marker=L.marker([${lat},${lon}],{draggable:true}).addTo(map);
function send(p){window.ReactNativeWebView.postMessage(JSON.stringify({lat:p.lat,lon:p.lng}));}
marker.on('dragend',function(){send(marker.getLatLng());});
map.on('click',function(e){marker.setLatLng(e.latlng);send(e.latlng);});
window.setPos=function(lat,lon){var ll=L.latLng(lat,lon);marker.setLatLng(ll);map.setView(ll,16);};
</script></body></html>`;
}

export const MapPicker = forwardRef<MapPickerHandle, Props>(function MapPicker({ lat, lon, onPick, height = 220 }, ref) {
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  // The page is built once with the initial position; later moves go through injectJavaScript.
  const html = useMemo(() => buildHtml(lat, lon), []); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({
    moveTo: (la, lo) => web.current?.injectJavaScript(`window.setPos(${la},${lo});true;`),
  }));

  return (
    <View style={{ height, borderRadius: 12, overflow: 'hidden' }}>
      <WebView
        ref={web}
        originWhitelist={['*']}
        source={{ html }}
        javaScriptEnabled
        nestedScrollEnabled
        onMessage={(e) => {
          try {
            const m = JSON.parse(e.nativeEvent.data) as { lat: number; lon: number };
            onPick(m.lat, m.lon);
          } catch {
            // ignore malformed messages
          }
        }}
      />
    </View>
  );
});
