//! Solo violin for the Starwake score. Audio runs in a separate worker.
//! The input is one phrase of PAL SID frequency words, sampled on gate rise.

use ndarray::hpc::audio::bowed::{Articulation, Phrase, Player, ViolinPreset, SAMPLE_RATE};
use std::cell::RefCell;

const NOTES: usize = 16;
const NOTE_SAMPLES: usize = SAMPLE_RATE as usize * 12 / 50;
const PAL_CLOCK: f32 = 985_248.0;

pub fn midi(word: u16) -> f32 {
    let hz = f32::from(word) * PAL_CLOCK / 16_777_216.0;
    69.0 + 12.0 * (hz / 440.0).log2()
}

pub fn perform(words: &[u16; NOTES], section: u32) -> Option<Vec<f32>> {
    use Articulation::{Detache, Legato, Martele, Spiccato};
    let mut line = Phrase::new(125.0).vibrato(12.0);
    for (i, &word) in words.iter().enumerate() {
        if !(54.9..=100.0).contains(&midi(word)) {
            return None;
        }
        let articulation = match (section % 4, i % 4) {
            (2, 0) => Martele,
            (1, 1 | 3) => Spiccato,
            (_, 0) => Detache,
            _ => Legato,
        };
        // One eighth at 125 bpm = 12 PAL ticks. Preserve the PRG's tuning.
        line = line.note(midi(word), 0.5, articulation);
    }
    let mut solo = Player::confident(
        ViolinPreset::golden().with_rosin(0.82),
        107 + u64::from(section),
    );
    let take = solo.play(&line.shaped(0.40, 0.77, 0.8));
    let first = (take.starts[0] * SAMPLE_RATE as f32).round() as usize;
    let mut pcm = vec![0.0; NOTES * NOTE_SAMPLES * 2];
    let mut peak: f32 = 0.0001;
    for (i, (out, stereo)) in pcm
        .as_chunks_mut::<2>()
        .0
        .iter_mut()
        .zip(take.audio.get(first..)?)
        .enumerate()
    {
        let taper = (i.min(NOTES * NOTE_SAMPLES - 1 - i) as f32 / 256.0).min(1.0);
        for (sample, v) in out.iter_mut().zip(stereo) {
            *sample = v * taper;
            peak = peak.max(sample.abs());
        }
    }
    for sample in &mut pcm {
        *sample *= 0.85 / peak;
    }
    Some(pcm)
}

thread_local! {
    static SCORE: RefCell<[u16; NOTES]> = const { RefCell::new([0; NOTES]) };
    static PCM: RefCell<Vec<f32>> = const { RefCell::new(Vec::new()) };
}

/// Collect one gate. Reject pitches outside the violin's working range.
#[no_mangle]
pub extern "C" fn write_note(index: usize, word: u16) -> bool {
    if index >= NOTES || !(54.9..=100.0).contains(&midi(word)) {
        return false;
    }
    SCORE.with(|score| score.borrow_mut()[index] = word);
    true
}

/// Returns a borrowed interleaved stereo f32 slice of fixed length, valid
/// until the next render. The caller copies it before starting a new phrase.
#[no_mangle]
pub extern "C" fn render(section: u32) -> *const f32 {
    let words = SCORE.with(|score| score.replace([0; NOTES]));
    let Some(recording) = perform(&words, section) else {
        return std::ptr::null();
    };
    PCM.with(|pcm| {
        pcm.replace(recording);
        pcm.borrow().as_ptr()
    })
}

#[no_mangle]
pub extern "C" fn frames() -> usize {
    NOTES * NOTE_SAMPLES
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sid_pitch_and_frame_grid() {
        let a = (440.0 * 16_777_216.0 / PAL_CLOCK).round() as u16;
        assert!((midi(a) - 69.0).abs() < 0.01);
        assert_eq!(frames(), 184_320);
        assert!(!write_note(NOTES, a));
        assert!(!write_note(0, 0));
        assert!(render(0).is_null());
        for i in 0..NOTES {
            assert!(write_note(i, a + 300 * (i % 5) as u16));
        }
        assert!(!render(0).is_null());
        PCM.with(|pcm| {
            let pcm = pcm.borrow();
            assert_eq!(pcm.len(), frames() * 2);
            assert!(pcm.iter().all(|x| x.is_finite() && x.abs() < 1.0));
            assert!(pcm.iter().any(|x| x.abs() > 0.1));
        });
        assert!(render(1).is_null());
    }
}
