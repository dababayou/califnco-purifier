import React, { useMemo } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';

interface Props {
  visible: boolean;
  razorpayKey: string;
  amountRupees: number;
  description: string;
  name: string;
  email: string;
  contact: string;
  onSuccess: (paymentId: string) => void;
  onClose: () => void;
}

// Razorpay Standard Checkout loaded in a WebView. Test mode works without an order id or a backend.
function buildHtml(p: Pick<Props, 'razorpayKey' | 'amountRupees' | 'description' | 'name' | 'email' | 'contact'>, color: string) {
  const options = JSON.stringify({
    key: p.razorpayKey,
    amount: Math.round(p.amountRupees * 100),
    currency: 'INR',
    name: 'AquaNova Store',
    description: p.description,
    prefill: { name: p.name, email: p.email, contact: p.contact },
    theme: { color },
  }).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"/></head>
<body style="background:#ffffff"><script src="https://checkout.razorpay.com/v1/checkout.js"></script><script>
function post(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));}
var options=${options};
options.handler=function(r){post({type:'success',paymentId:r.razorpay_payment_id});};
options.modal={ondismiss:function(){post({type:'dismiss'});}};
var rzp=new Razorpay(options);
window.onload=function(){rzp.open();};
</script></body></html>`;
}

export function RazorpaySheet({ visible, onSuccess, onClose, ...rest }: Props) {
  const { colors } = useTheme();
  const html = useMemo(
    () => (visible ? buildHtml(rest, colors.primary) : ''),
    // Rebuild only when the sheet opens or the amount changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visible, rest.amountRupees],
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, paddingTop: 44 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: '#0B1B2B' }}>Secure payment (test mode)</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Ionicons name="close" size={24} color="#0B1B2B" />
          </Pressable>
        </View>
        {visible ? (
          <WebView
            originWhitelist={['*']}
            source={{ html }}
            javaScriptEnabled
            domStorageEnabled
            onMessage={(e) => {
              try {
                const m = JSON.parse(e.nativeEvent.data) as { type: string; paymentId?: string };
                if (m.type === 'success' && m.paymentId) onSuccess(m.paymentId);
                else if (m.type === 'dismiss') onClose();
              } catch {
                // ignore malformed messages
              }
            }}
          />
        ) : null}
      </View>
    </Modal>
  );
}
