
import Button from "../components/Button";
import { useRef, useState } from "react";
import { BACKEND_URL } from "../config";
import { Input } from "../components/Input";
import axios from "axios";
import { getErrorMessage } from "../errors";
import { Link, useLocation, useNavigate } from "react-router-dom";

export function Signin(){

    const usernameRef = useRef<HTMLInputElement>(null);
    const passwordRef = useRef<HTMLInputElement>(null);
    const navigate = useNavigate()
    const signedUp = useLocation().state?.signedUp;
    const [error, setError] = useState("");

    async function signin() {
        const username = usernameRef.current?.value;
        const password = passwordRef.current?.value;
       
        setError("");
        try {
            const response = await axios.post(BACKEND_URL + "/api/v1/signin",{
                username,
                password
            })
            const jwt = response.data.token;
            localStorage.setItem("token", jwt);
            navigate("/dashboard")
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    return <div className="h-screen w-screen bg-gray-200 flex 
                           justify-center items-center">
                <div className="bg-white rounded-xl border min-w-48 p-8">
                    {signedUp && <p className="text-sm px-2">Account created. Sign in to continue.</p>}
                    <Input reference={usernameRef} placeholder="Username"/>
                    <Input reference={passwordRef} placeholder="Password" type="password"/>
                    {error && <p className="text-red-600 text-sm px-2 max-w-60">{error}</p>}
                    <div className="flex justify-center pt-4">
                        <Button onClick={signin} loading={false} variant="primary" text="Signin" size="md" fullWidth={true}/>
                    </div>
                    <p className="text-sm text-center pt-4">New here? <Link to="/signup" className="text-purple-600">Create an account</Link></p>
                </div>

            </div>
}