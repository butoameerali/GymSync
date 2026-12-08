import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import { Globe, RefreshCw, WifiOff } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewNavigation,
  type WebViewProps,
} from 'react-native-webview';
import type { ShouldStartLoadRequest, WebViewErrorEvent } from 'react-native-webview/lib/WebViewTypes';

const SafeWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView> }
>;

const STORAGE_URL_KEY = 'gymsync_web_url';
const PRODUCTION_WEB_URL = 'https://gym-sync-xdny.vercel.app';

function getDefaultWebUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_WEB_URL;
  if (envUrl) return envUrl.replace(/\/+$/, '');

  if (__DEV__) {
    const hostUri = Constants.expoConfig?.hostUri;
    if (hostUri && Platform.OS !== 'web') {
      const host = hostUri.split(':')[0];
      if (host && host !== 'localhost' && host !== '127.0.0.1') {
        return `http://${host}:5173`;
      }
    }
    if (Platform.OS === 'android') {
      return 'http://10.0.2.2:5173';
    }
    return 'http://localhost:5173';
  }

  return PRODUCTION_WEB_URL;
}

export default function GymSyncWebApp() {
  const webViewRef = useRef<WebView>(null);
  const [targetUrl, setTargetUrl] = useState<string | null>(null);
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [canGoBack, setCanGoBack] = useState(false);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const hasLoadedOnceRef = useRef(false);
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showUrlEditor, setShowUrlEditor] = useState(false);

  const sendGpsToWebView = useCallback((payload: Record<string, unknown>) => {
    const serialized = JSON.stringify(payload);
    webViewRef.current?.injectJavaScript(
      `window.dispatchEvent(new CustomEvent('gymsync-native-gps', { detail: ${serialized} })); true;`
    );
  }, []);

  const stopNativeGps = useCallback(() => {
    if (locationSubRef.current) {
      locationSubRef.current.remove();
      locationSubRef.current = null;
    }
  }, []);

  const startNativeGps = useCallback(async () => {
    try {
      stopNativeGps();
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        sendGpsToWebView({ error: 'Location permission denied' });
        return;
      }

      const initial = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }).catch(() => null);
      if (initial) {
        sendGpsToWebView({
          lat: initial.coords.latitude,
          lon: initial.coords.longitude,
          accuracy: initial.coords.accuracy ?? 0,
          speed: initial.coords.speed ?? null,
        });
      }

      locationSubRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 1500,
          distanceInterval: 2,
        },
        (pos) => {
          sendGpsToWebView({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracy: pos.coords.accuracy ?? 0,
            speed: pos.coords.speed ?? null,
          });
        }
      );
    } catch {
      sendGpsToWebView({ error: 'Turn on Phone GPS / Location' });
    }
  }, [sendGpsToWebView, stopNativeGps]);

  const handleWebViewMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        if (msg?.type === 'START_NATIVE_GPS') {
          startNativeGps();
        } else if (msg?.type === 'STOP_NATIVE_GPS') {
          stopNativeGps();
        }
      } catch {
        // ignore non-JSON messages
      }
    },
    [startNativeGps, stopNativeGps]
  );

  useEffect(() => {
    return () => stopNativeGps();
  }, [stopNativeGps]);

  useEffect(() => {
    if (!isInitialLoading) return;
    const safetyTimer = setTimeout(() => {
      hasLoadedOnceRef.current = true;
      setIsInitialLoading(false);
    }, 5000);
    return () => clearTimeout(safetyTimer);
  }, [isInitialLoading]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const saved = await AsyncStorage.getItem(STORAGE_URL_KEY);
        const resolved = saved || getDefaultWebUrl();
        if (active) {
          setTargetUrl(resolved);
          setCustomUrlInput(resolved);
        }
      } catch {
        const fallback = getDefaultWebUrl();
        if (active) {
          setTargetUrl(fallback);
          setCustomUrlInput(fallback);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [canGoBack]);

  const applyUrl = useCallback(async (url: string) => {
    const cleaned = url.trim().replace(/\/+$/, '');
    if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
      return;
    }
    await AsyncStorage.setItem(STORAGE_URL_KEY, cleaned);
    hasLoadedOnceRef.current = false;
    setLoadError(null);
    setIsInitialLoading(true);
    setShowUrlEditor(false);
    setTargetUrl(cleaned);
    setCustomUrlInput(cleaned);
  }, []);

  const handleRetry = useCallback(() => {
    hasLoadedOnceRef.current = false;
    setLoadError(null);
    setIsInitialLoading(true);
    webViewRef.current?.reload();
  }, []);

  if (!targetUrl) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      </SafeAreaView>
    );
  }

  if (Platform.OS === 'web') {
    return (
      <SafeAreaView style={styles.container}>
        <iframe
          src={targetUrl}
          style={{ width: '100%', height: '100%', border: 'none' }}
          title="GymSync"
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {loadError ? (
        <View style={styles.errorContainer}>
          <View style={styles.errorIconWrap}>
            <WifiOff size={36} color="#ef4444" />
          </View>
          <Text style={styles.errorTitle}>Could not load GymSync</Text>
          <Text style={styles.errorSubtitle}>
            Unable to reach {targetUrl}. Make sure the frontend server is running or switch to the
            live app.
          </Text>

          <View style={styles.btnStack}>
            <Pressable onPress={handleRetry} style={styles.primaryBtn}>
              <RefreshCw size={16} color="#ffffff" />
              <Text style={styles.primaryBtnText}>Retry Connection</Text>
            </Pressable>

            <Pressable
              onPress={() => applyUrl(PRODUCTION_WEB_URL)}
              style={styles.secondaryBtn}
            >
              <Globe size={16} color="#f8fafc" />
              <Text style={styles.secondaryBtnText}>Open Live GymSync (Vercel)</Text>
            </Pressable>

            <Pressable
              onPress={() => setShowUrlEditor((prev) => !prev)}
              style={styles.ghostBtn}
            >
              <Text style={styles.ghostBtnText}>
                {showUrlEditor ? 'Hide Custom URL' : 'Enter Custom URL'}
              </Text>
            </Pressable>
          </View>

          {showUrlEditor && (
            <View style={styles.urlEditor}>
              <TextInput
                value={customUrlInput}
                onChangeText={setCustomUrlInput}
                placeholder="http://192.168.1.10:5173"
                placeholderTextColor="#64748b"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={styles.urlInput}
              />
              <Pressable
                onPress={() => applyUrl(customUrlInput)}
                style={styles.saveUrlBtn}
              >
                <Text style={styles.primaryBtnText}>Load URL</Text>
              </Pressable>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.webviewWrap}>
          <SafeWebView
            ref={webViewRef}
            source={{ uri: targetUrl }}
            style={styles.webview}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            geolocationEnabled
            allowFileAccess
            allowsBackForwardNavigationGestures
            pullToRefreshEnabled
            mixedContentMode="compatibility"
            originWhitelist={['*']}
            onMessage={handleWebViewMessage}
            onNavigationStateChange={(navState: WebViewNavigation) => {
              setCanGoBack(navState.canGoBack);
            }}
            onLoadProgress={({ nativeEvent }) => {
              if (nativeEvent.progress >= 0.85 && !hasLoadedOnceRef.current) {
                hasLoadedOnceRef.current = true;
                setIsInitialLoading(false);
              }
            }}
            onLoadEnd={() => {
              hasLoadedOnceRef.current = true;
              setIsInitialLoading(false);
            }}
            onError={(syntheticEvent: WebViewErrorEvent) => {
              const { description } = syntheticEvent.nativeEvent;
              hasLoadedOnceRef.current = true;
              setIsInitialLoading(false);
              setLoadError(description || 'Network error');
            }}
            onHttpError={(syntheticEvent) => {
              const { statusCode, description } = syntheticEvent.nativeEvent;
              if (statusCode >= 400) {
                hasLoadedOnceRef.current = true;
                setIsInitialLoading(false);
                setLoadError(`Server returned HTTP ${statusCode}${description ? `: ${description}` : ''}`);
              }
            }}
            onShouldStartLoadWithRequest={(request: ShouldStartLoadRequest) => {
              const { url } = request;
              if (
                url.startsWith('mailto:') ||
                url.startsWith('tel:') ||
                url.startsWith('intent:')
              ) {
                Linking.openURL(url).catch(() => {});
                return false;
              }
              return true;
            }}
          />
          {isInitialLoading && (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator size="large" color="#2563eb" />
              <Text style={styles.loadingText}>Loading GymSync...</Text>
            </View>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090b10',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webviewWrap: {
    flex: 1,
  },
  webview: {
    flex: 1,
    backgroundColor: '#090b10',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(9, 11, 16, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: '600',
  },
  errorContainer: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  errorIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorTitle: {
    color: '#f8fafc',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  errorSubtitle: {
    color: '#94a3b8',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    maxWidth: 320,
  },
  btnStack: {
    width: '100%',
    maxWidth: 320,
    gap: 10,
    marginTop: 8,
  },
  primaryBtn: {
    backgroundColor: '#2563eb',
    borderRadius: 12,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: '#11141b',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    color: '#f8fafc',
    fontSize: 14,
    fontWeight: '600',
  },
  ghostBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: {
    color: '#60a5fa',
    fontSize: 13,
    fontWeight: '600',
  },
  urlEditor: {
    width: '100%',
    maxWidth: 320,
    gap: 10,
    marginTop: 4,
  },
  urlInput: {
    backgroundColor: '#11141b',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 46,
    color: '#f8fafc',
    fontSize: 14,
  },
  saveUrlBtn: {
    backgroundColor: '#10b981',
    borderRadius: 10,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
