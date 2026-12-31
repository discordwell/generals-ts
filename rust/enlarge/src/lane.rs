//! Some numbers at once, as many as the processor has room for in one register.

#[cfg(target_arch = "wasm32")]
mod own {
    use std::arch::wasm32::*;
    pub type Lane = v128;
    pub const WIDTH: usize = 4;
    #[inline(always)]
    pub fn load(from: &[f32; WIDTH]) -> Lane {
        // SAFETY: v128_load takes any address, and there are 16 bytes.
        unsafe { v128_load(from.as_ptr().cast()) }
    }
    #[inline(always)]
    pub fn store(lane: Lane) -> [f32; WIDTH] {
        let mut to = [0.0; WIDTH];
        // SAFETY: as above
        unsafe { v128_store(to.as_mut_ptr().cast(), lane) };
        to
    }
    #[inline(always)]
    pub fn all(number: f32) -> Lane {
        f32x4_splat(number)
    }
    #[inline(always)]
    pub fn add_product(sum: Lane, a: Lane, b: Lane) -> Lane {
        f32x4_add(sum, f32x4_mul(a, b))
    }
}

#[cfg(all(target_arch = "x86_64", target_feature = "fma"))]
mod own {
    use std::arch::x86_64::*;
    pub type Lane = __m256;
    pub const WIDTH: usize = 8;
    #[inline(always)]
    pub fn load(from: &[f32; WIDTH]) -> Lane {
        // SAFETY: there are 32 bytes, and the program is only built so for processors that have this.
        unsafe { _mm256_loadu_ps(from.as_ptr()) }
    }
    #[inline(always)]
    pub fn store(lane: Lane) -> [f32; WIDTH] {
        let mut to = [0.0; WIDTH];
        // SAFETY: as above
        unsafe { _mm256_storeu_ps(to.as_mut_ptr(), lane) };
        to
    }
    #[inline(always)]
    pub fn all(number: f32) -> Lane {
        // SAFETY: as above
        unsafe { _mm256_set1_ps(number) }
    }
    #[inline(always)]
    pub fn add_product(sum: Lane, a: Lane, b: Lane) -> Lane {
        // SAFETY: as above
        unsafe { _mm256_fmadd_ps(a, b, sum) }
    }
}

#[cfg(not(any(target_arch = "wasm32", all(target_arch = "x86_64", target_feature = "fma"))))]
mod own {
    pub type Lane = [f32; WIDTH];
    pub const WIDTH: usize = 4;
    #[inline(always)]
    pub fn load(from: &[f32; WIDTH]) -> Lane {
        *from
    }
    #[inline(always)]
    pub fn store(lane: Lane) -> [f32; WIDTH] {
        lane
    }
    #[inline(always)]
    pub fn all(number: f32) -> Lane {
        [number; WIDTH]
    }
    #[inline(always)]
    pub fn add_product(sum: Lane, a: Lane, b: Lane) -> Lane {
        std::array::from_fn(|i| sum[i] + a[i] * b[i])
    }
}

pub use own::*;
