// ============================================================
//  AppNavigator.tsx — Auth gate + profile selection + app tabs
// ============================================================

import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createStackNavigator }     from "@react-navigation/stack";
import { NavigationContainer }      from "@react-navigation/native";
import { Text }                     from "react-native";

import DashboardScreen       from "../screens/DashboardScreen";
import TransactionsScreen    from "../screens/TransactionsScreen";
import AddTransactionScreen  from "../screens/AddTransactionScreen";
import StatementsScreen      from "../screens/StatementsScreen";
import AuditFlagsScreen      from "../screens/AuditFlagsScreen";
import TaxCalculatorScreen   from "../screens/TaxCalculatorScreen";

import { useAuth }             from "../Auth/AuthContext";
import LoginScreen             from "../Screens/LoginScreen";
import RegisterScreen          from "../Screens/RegisterScreen";
import BusinessCodeScreen      from "../Screens/BusinessCodeScreen";
import ProfilePickerScreen     from "../Screens/ProfilePickerScreen";
import ProfileScreen           from "../Screens/ProfileScreen";
import JoinBusinessScreen      from "../Screens/JoinBusinessScreen";
import ManageBusinessScreen    from "../Screens/ManageBusinessScreen";

const Tab   = createBottomTabNavigator();
const Stack = createStackNavigator();

// Stack for the Transactions tab (list + add)
function TransactionsStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Transactions" component={TransactionsScreen} options={{ title: "Transactions" }} />
      <Stack.Screen name="AddTransaction" component={AddTransactionScreen} options={{ title: "Add Transaction" }} />
    </Stack.Navigator>
  );
}

// Stack for the Profile tab (profile + join / manage business)
function ProfileStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="ProfileHome" component={ProfileScreen} options={{ title: "Profile" }} />
      <Stack.Screen name="JoinBusiness" component={JoinBusinessScreen} options={{ title: "Join a business" }} />
      <Stack.Screen name="ManageBusiness" component={ManageBusinessScreen} options={{ title: "Manage business" }} />
    </Stack.Navigator>
  );
}

// Signed out: sign in, or create a personal / business account
function AuthStack() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Register" component={RegisterScreen} options={{ title: "Create account" }} />
    </Stack.Navigator>
  );
}

function MainTabs() {
  return (
      <Tab.Navigator
        screenOptions={({ route }) => ({
          tabBarIcon: ({ focused }) => {
            const icons: Record<string, string> = {
              Dashboard:   "🏠",
              Transactions: "💳",
              Upload:      "📄",
              AuditFlags:  "🚩",
              TaxCalc:     "🧮",
              Profile:     "👤",
            };
            return <Text style={{ fontSize: focused ? 22 : 18 }}>{icons[route.name]}</Text>;
          },
          tabBarActiveTintColor:   "#007AFF",
          tabBarInactiveTintColor: "gray",
          headerStyle:             { backgroundColor: "#f8f9fa" },
          headerTitleAlign:        "center",
          tabBarStyle:             { paddingBottom: 5, height: 60 },
        })}
      >
        <Tab.Screen
          name="Dashboard"
          component={DashboardScreen}
          options={{ title: "Home" }}
        />
        <Tab.Screen
          name="Transactions"
          component={TransactionsStack}
          options={{ title: "Transactions", headerShown: false }}
        />
        <Tab.Screen
          name="Upload"
          component={StatementsScreen}
          options={{ title: "Upload" }}
        />
        <Tab.Screen
          name="AuditFlags"
          component={AuditFlagsScreen}
          options={{ title: "Flags" }}
        />
        <Tab.Screen
          name="TaxCalc"
          component={TaxCalculatorScreen}
          options={{ title: "Tax Calc" }}
        />
        <Tab.Screen
          name="Profile"
          component={ProfileStack}
          options={{ title: "Profile", headerShown: false }}
        />
      </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { token, active, newBusinessCode } = useAuth();

  // Order matters: signed out -> keep-your-code (business sign-up only)
  // -> choose a profile (personal user who also has businesses) -> the app.
  let content: React.ReactElement;
  if (!token)               content = <AuthStack />;
  else if (newBusinessCode) content = <BusinessCodeScreen />;
  else if (!active)         content = <ProfilePickerScreen />;
  else                      content = <MainTabs />;

  return <NavigationContainer>{content}</NavigationContainer>;
}
