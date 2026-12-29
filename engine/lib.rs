// The caller owns a single synchronous inference session per Wasm instance.
const PARAMS: &[u8; 21352] = include_bytes!("model.bin");
static mut VALUES: [f32; 202] = [0.; 202];

#[no_mangle]
pub extern "C" fn buffer() -> *mut f32 {
    (&raw mut VALUES).cast()
}

fn param(i: usize) -> f32 {
    f32::from_le_bytes(PARAMS[i * 4..i * 4 + 4].try_into().unwrap())
}

#[no_mangle]
pub extern "C" fn predict(mask_a: u32, mask_b: u32) {
    // This module has no threads, imports or reentrant callbacks. Input occupies
    // 0..144. Each subsequent layer is written after the previous layer.
    let v = unsafe { &mut *(&raw mut VALUES) };
    let mut p = 0;
    let mut start = 0;
    for (width, count, mask) in [(144, 32, mask_a), (32, 16, mask_b), (16, 10, 0)] {
        let dest = start + width;
        for j in 0..count {
            let mut sum = param(p + width * count + j);
            for k in 0..width {
                sum += v[start + k] * param(p + j * width + k);
            }
            v[dest + j] = if count == 10 {
                sum
            } else if mask & (1 << j) != 0 {
                0.
            } else {
                sum.max(0.)
            };
        }
        p += (width + 1) * count;
        start = dest;
    }
    let logits = &mut v[start..];
    let max = logits.iter().copied().fold(f32::NEG_INFINITY, f32::max);
    let mut total = 0.;
    for x in logits.iter_mut() {
        *x = (*x - max).exp();
        total += *x;
    }
    for x in logits {
        *x /= total;
    }
}

#[no_mangle]
pub extern "C" fn weight(index: usize) -> f32 {
    param(index)
}
