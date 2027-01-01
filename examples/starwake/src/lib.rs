//! Experimental SID phrase to physical violin bridge.
use ndarray::hpc::audio::bowed::{Articulation, Phrase, Player, ViolinPreset, SAMPLE_RATE};
const PAL_CLOCK: f32 = 985_248.0;
pub fn midi(word: u16) -> f32 {
    69.0 + 12.0 * (f32::from(word) * PAL_CLOCK / 16_777_216.0 / 440.0).log2()
}
pub fn perform(words: &[u16; 16], section: u32) -> Option<Vec<f32>> {
    use Articulation::{Detache, Legato, Martele, Spiccato};
    let mut line = Phrase::new(125.0).vibrato(12.0);
    for (i, &word) in words.iter().enumerate() {
        let pitch = midi(word);
        if !(54.9..=100.0).contains(&pitch) { return None; }
        let articulation = match (section % 4, i % 4) {
            (2, 0) => Martele,
            (1, 1 | 3) => Spiccato,
            (_, 0) => Detache,
            _ => Legato,
        };
        line = line.note(pitch, 0.5, articulation);
    }
    let mut solo = Player::confident(ViolinPreset::golden().with_rosin(0.82), 107 + u64::from(section));
    let take = solo.play(&line.shaped(0.40, 0.77, 0.8));
    let first = (take.starts[0] * SAMPLE_RATE as f32).round() as usize;
    let frames = 16 * SAMPLE_RATE as usize * 12 / 50;
    let mut pcm = vec![0.0; frames * 2];
    for (out, stereo) in pcm.chunks_exact_mut(2).zip(take.audio.get(first..)?.iter()) {
        for (sample, v) in out.iter_mut().zip(stereo) { *sample = *v; }
    }
    Some(pcm)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pitch() {
        let a = (440.0 * 16_777_216.0 / PAL_CLOCK).round() as u16;
        assert!((midi(a)-69.0).abs()<0.01);
        assert!(perform(&[0;16],0).is_none());
    }
}
