import { randomInt } from "crypto";

// Anyone with a share link can open it, so it must not be guessable.
// randomInt is cryptographically secure; Math.random is not.
export function random(len:number) {
    const options = "qwertyuioasdfghjklzxcvbnm12345678";

    let ans = "";

    for (let i = 0; i < len; i++) {
        ans += options[randomInt(options.length)]
    }

    return ans;
}
