import { useRef, useState } from "react";
import Button from "../components/Button";
import { Input } from "../components/Input";
import { BACKEND_URL } from "../config";
import axios from "axios";
import { getErrorMessage } from "../errors";
import { Link, useNavigate } from "react-router-dom";

export function Signup(){

    const usernameRef = useRef<HTMLInputElement>(null);
    const passwordRef = useRef<HTMLInputElement>(null);
    const navigate = useNavigate();
    const [error, setError] = useState("");

    async function signup() {
        const username = usernameRef.current?.value;
        const password = passwordRef.current?.value;
       
        setError("");
        try {
            await axios.post(BACKEND_URL + "/api/v1/signup",{
                username,
                password
            })
        } catch (err) {
            setError(getErrorMessage(err));
            return;
        }
        navigate("/signin", { state: { signedUp: true } });
    }

    return <div className="h-screen w-screen bg-gray-200 flex 
                           justify-center items-center">
                <div className="bg-white rounded-xl border min-w-48 p-8">
                    <Input reference={usernameRef} placeholder="Username"/>
                    <Input reference={passwordRef} placeholder="Password" type="password"/>
                    {error && <p className="text-red-600 text-sm px-2 max-w-60">{error}</p>}
                    <div className="flex justify-center pt-4">
                        <Button onClick={signup} loading={false} variant="primary" text="Signup" 
                                size="md" fullWidth={true}/>
                    </div>
                    <p className="text-sm text-center pt-4">Already have an account? <Link to="/signin" className="text-purple-600">Sign in</Link></p>
                </div>

            </div>
}