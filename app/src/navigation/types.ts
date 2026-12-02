import { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Shop: undefined;
  Cart: undefined;
  Orders: undefined;
  Service: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList>;
  Product: { productId: string };
  Checkout: undefined;
};
