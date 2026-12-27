const LIMIT = 90000;

// Shrinks a poster or photo, keeping its shape, until it is small enough to save.
export async function toSessionPhoto(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Choose a JPG, PNG or WebP image.");
    const image = await createImageBitmap(file).catch(() => { throw new Error("That image could not be read."); });
    const canvas = document.createElement("canvas");
    for (const width of [900, 720, 560, 420]) {
        const scale = Math.min(1, width / image.width, width / image.height);
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.8, 0.6]) {
            const data = canvas.toDataURL("image/jpeg", quality);
            if (data.length <= LIMIT) return data;
        }
    }
    throw new Error("That image is too detailed. Try a smaller one.");
}
