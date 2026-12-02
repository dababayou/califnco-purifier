import React, { useMemo } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';
import type { PaymentProof, PaymentSession } from '../lib/razorpay';

interface Props {
  visible: boolean;
  session: PaymentSession | null;
  description: string;
  name: string;
  email: string;
  contact: string;
  onSuccess: (proof: PaymentProof) => void;
  onClose: () => void;
}

function buildHtml(session: PaymentSession, p: Pick<Props, 'description' | 'name' | 'email' | 'contact'>, color: string) {
  const options = JSON.stringify({
    key: session.keyId,
    order_id: session.orderId,
    amount: session.amount,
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
options.handler=function(r){post({type:'success',orderId:r.razorpay_order_id,paymentId:r.razorpay_payment_id,signature:r.razorpay_signature});};
options.modal={ondismiss:function(){post({type:'dismiss'});}};
var rzp=new Razorpay(options);
window.onload=function(){rzp.open();};
</script></body></html>`;
}

export function RazorpaySheet({ visible, session, onSuccess, onClose, name, email, contact, description }: Props) {
  const { colors } = useTheme();
  const html = useMemo(
    () => (visible && session ? buildHtml(session, { name, email, contact, description }, colors.primary) : ''),
    [visible, session, name, email, contact, description, colors.primary],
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
        {visible && session ? (
          <WebView
            originWhitelist={['*']}
            source={{ html }}
            javaScriptEnabled
            domStorageEnabled
            onMessage={(e) => {
              try {
                const m = JSON.parse(e.nativeEvent.data) as Partial<PaymentProof> & { type: string };
                if (m.type === 'success' && m.orderId === session.orderId && m.paymentId && m.signature) {
                  onSuccess({ orderId: m.orderId, paymentId: m.paymentId, signature: m.signature });
                }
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
