import axios from "axios";

// Turns a failed request into a message we can show the user.
export function getErrorMessage(err: unknown): string {
    if (axios.isAxiosError(err)) {
        if (!err.response) return "Cannot reach the server. Is the backend running?";
        return err.response.data?.message ?? "Something went wrong";
    }
    return "Something went wrong";
}
