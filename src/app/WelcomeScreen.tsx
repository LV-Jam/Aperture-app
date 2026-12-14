import { router } from "expo-router";
import { StyleSheet, Text } from "react-native";
import Button from "@/components/Button";
import AppScreen from "../components/AppScreen";

export default function WelcomeScreen() {

    function openLogin() {
        router.replace("/login");
    }

    return (
        <AppScreen centered>
            <Text style={styles.heading}>Welcome to My Tasks</Text>
            <Text style={styles.subtitle}>A clearer day!</Text>

            <Button onPress={openLogin} label="Get Started" />
        </AppScreen>
    )
}

const styles = StyleSheet.create({

    heading: {
        fontSize: 34, fontWeight: "bold", color: "#203B35"
    },
    subtitle: {
        fontSize: 18, lineHeight: 26, color: "#61736b", marginVertical: 20
    }
})
