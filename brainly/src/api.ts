import axios from "axios";
import { BACKEND_URL } from "./config";
import type { Content, ContentType, Source } from "./types";

const withAuth = () => ({ headers: { "Authorization": localStorage.getItem("token") } });

export function saveNotes(contentId: string, notes: string) {
    return axios.patch(`${BACKEND_URL}/api/v1/content`, { contentId, notes }, withAuth());
}

export function processAgain(contentId: string) {
    return axios.post(`${BACKEND_URL}/api/v1/content/process`, { contentId }, withAuth());
}

export interface AskReply {
    found: boolean;
    answer: string;
    sources: Source[];
}

export async function ask(question: string): Promise<AskReply> {
    return (await axios.post(`${BACKEND_URL}/api/v1/ask`, { question }, withAuth())).data;
}

export async function search(question: string): Promise<Source[]> {
    return (await axios.post(`${BACKEND_URL}/api/v1/search`, { question }, withAuth())).data.results;
}

export function sendFeedback(feedback: { question: string; answer: string; helpful: boolean; comment: string }) {
    return axios.post(`${BACKEND_URL}/api/v1/feedback`, feedback, withAuth());
}

export function addContent(content: { title: string; link: string; type: ContentType; notes: string }) {
    return axios.post(`${BACKEND_URL}/api/v1/content`, content, withAuth());
}

export function signup(username: string, password: string) {
    return axios.post(`${BACKEND_URL}/api/v1/signup`, { username, password });
}

export async function signin(username: string, password: string) {
    const { data } = await axios.post(`${BACKEND_URL}/api/v1/signin`, { username, password });
    localStorage.setItem("token", data.token);
}

export interface Account {
    username: string;
    items: number;
    ready: number;
    shareHash: string | null;
}

export async function getAccount(): Promise<Account> {
    return (await axios.get(`${BACKEND_URL}/api/v1/account`, withAuth())).data;
}

export async function changePassword(currentPassword: string, newPassword: string) {
    const { data } = await axios.post(`${BACKEND_URL}/api/v1/account/password`, { currentPassword, newPassword }, withAuth());
    localStorage.setItem("token", data.token);
}

export function deleteAccount(password: string) {
    return axios.delete(`${BACKEND_URL}/api/v1/account`, { ...withAuth(), data: { password } });
}

// Gives the share link, or null after switching sharing off
export async function setSharing(share: boolean): Promise<string | null> {
    const { data } = await axios.post(`${BACKEND_URL}/api/v1/brain/share`, { share }, withAuth());
    return share ? data.hash : null;
}

export const shareUrl = (hash: string) => `${window.location.origin}/share/${hash}`;

export async function getSharedBrain(hash: string, signal: AbortSignal): Promise<{ username: string; content: Content[] }> {
    return (await axios.get(`${BACKEND_URL}/api/v1/brain/${encodeURIComponent(hash)}`, { signal })).data;
}
