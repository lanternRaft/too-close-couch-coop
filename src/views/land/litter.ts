const square = (x: number) => x * x;

// Mirror the vertex shader's wrap and skip only instances with zero scale.
// Keep a small margin at both radii for GPU float rounding.
export function selectLitter(
    seeds: Float32Array,
    count: number,
    lumps: Float32Array,
    straw: Float32Array,
    reach: number,
    middle: { x: number; y: number },
    foot: { x: number; y: number },
    hasScar: (x: number, z: number) => boolean,
) {
    const size = reach * 2;
    const limit = square(reach + 0.01);
    const seam = square(reach - 0.01);
    let dirtCount = 0, strawCount = 0;
    for (let i = 0; i < count * 4; i += 4) {
        const sx = seeds[i] * size;
        const sz = seeds[i + 1] * size;
        const x = sx + Math.floor((middle.x - sx) / size + 0.5) * size;
        const z = sz + Math.floor((middle.y - sz) / size + 0.5) * size;
        const distance = square(x - middle.x) + square(z - middle.y);
        if (distance > limit) continue;
        // At the wrap seam float rounding can choose the opposite copy.
        if (
            distance < seam &&
            square(x - foot.x) + square(z - foot.y) > square(35.01) &&
            !hasScar(x, z)
        ) continue;
        const stalk = seeds[i + 3] >= Math.fround(0.7);
        const batch = stalk ? straw : lumps;
        const offset = (stalk ? strawCount++ : dirtCount++) * 4;
        for (let j = 0; j < 4; j++) batch[offset + j] = seeds[i + j];
    }
    return [dirtCount, strawCount] as const;
}
