import {useUser} from "@clerk/expo";
import {Redirect, Tabs, useRouter} from "expo-router";
import {Ionicons} from "@expo/vector-icons";
import * as Notifications from "expo-notifications";
import {useEffect} from "react";
import {COLORS} from "../../../constants/colors";

Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

export default function Layout() {
    const { isSignedIn,isLoaded } = useUser();
    const router = useRouter();

    useEffect(() => {
        if (!isLoaded || !isSignedIn) return undefined;

        const openNotification = (response) => {
            const groupId = response.notification.request.content.data?.groupId;
            if (typeof groupId === "string") {
                router.push({ pathname: "/(root)/group-details", params: { groupId } });
            } else {
                router.push("/(root)/notification-center");
            }
        };
        const subscription = Notifications.addNotificationResponseReceivedListener(openNotification);
        Notifications.getLastNotificationResponseAsync()
            .then(async (response) => {
                if (!response) return;
                openNotification(response);
                await Notifications.clearLastNotificationResponseAsync();
            })
            .catch((error) => console.error("Could not read notification response:", error));

        return () => subscription.remove();
    }, [isLoaded, isSignedIn, router]);

    if (!isLoaded) 
        return null;
    if (!isSignedIn) {
        return <Redirect href="/(auth)/sign-in" />
    }
    

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: COLORS.primary,
                tabBarInactiveTintColor: COLORS.textLight,
                tabBarStyle: {
                    height: 66,
                    paddingTop: 8,
                    paddingBottom: 8,
                    backgroundColor: COLORS.card,
                    borderTopColor: COLORS.border,
                },
                tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    title: "Home",
                    tabBarIcon: ({ color, size }) => <Ionicons name="home" color={color} size={size} />,
                }}
            />
            <Tabs.Screen
                name="statistics"
                options={{
                    title: "Statistics",
                    tabBarIcon: ({ color, size }) => <Ionicons name="bar-chart" color={color} size={size} />,
                }}
            />
            <Tabs.Screen
                name="budget"
                options={{
                    title: "Budget",
                    tabBarIcon: ({ color, size }) => <Ionicons name="wallet" color={color} size={size} />,
                }}
            />
            <Tabs.Screen
                name="split-bills"
                options={{
                    title: "Split",
                    tabBarIcon: ({ color, size }) => <Ionicons name="people" color={color} size={size} />,
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: "Profile",
                    tabBarIcon: ({ color, size }) => <Ionicons name="person" color={color} size={size} />,
                }}
            />
            <Tabs.Screen name="create" options={{ href: null, tabBarStyle: { display: "none" } }} />
            <Tabs.Screen name="assistant" options={{ href: null, tabBarStyle: { display: "none" } }} />
            <Tabs.Screen name="send-money" options={{ href: null, tabBarStyle: { display: "none" } }} />
            <Tabs.Screen name="scan-qr" options={{ href: null, tabBarStyle: { display: "none" } }} />
            <Tabs.Screen name="my-qr" options={{ href: null, tabBarStyle: { display: "none" } }} />
            <Tabs.Screen name="create-group" options={{ href: null, tabBarStyle: { display: "none" } }} />
            <Tabs.Screen name="group-details" options={{ href: null, tabBarStyle: { display: "none" } }} />
            <Tabs.Screen name="add-expense" options={{ href: null, tabBarStyle: { display: "none" } }} />
            <Tabs.Screen name="payment-requests" options={{ href: null, tabBarStyle: { display: "none" } }} />
            <Tabs.Screen name="invite-members" options={{ href: null, tabBarStyle: { display: "none" } }} />
            <Tabs.Screen name="notification-center" options={{ href: null, tabBarStyle: { display: "none" } }} />
        </Tabs>
    )
    
}