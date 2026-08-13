/**
 * App.js — navegação principal do Finance Chat Mobile.
 * Usa React Navigation com stack nativo.
 * Req. 7.1: módulos NLP e Agente importados de shared/.
 */

import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View, ActivityIndicator } from 'react-native';
import { getToken } from './services/api.js';
import LoginScreen from './screens/LoginScreen.js';
import RegisterScreen from './screens/RegisterScreen.js';
import ChatScreen from './screens/ChatScreen.js';
import ReportsScreen from './screens/ReportsScreen.js';

const Stack = createNativeStackNavigator();

export default function App() {
  const [initialRoute, setInitialRoute] = useState(null);

  // Verificar token salvo para decidir rota inicial
  useEffect(() => {
    getToken().then(token => {
      setInitialRoute(token ? 'Chat' : 'Login');
    });
  }, []);

  if (!initialRoute) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{ headerShown: false }}
      >
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="Chat" component={ChatScreen} />
        <Stack.Screen
          name="Reports"
          component={ReportsScreen}
          options={{ headerShown: true, title: 'Relatórios' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
