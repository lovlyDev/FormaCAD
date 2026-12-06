use ed25519_dalek::{Signature, Signer, SigningKey, Verifier, VerifyingKey};

fn bytes<const N: usize>(hex: &str) -> [u8; N] {
    assert_eq!(hex.len(), N * 2);
    std::array::from_fn(|i| u8::from_str_radix(&hex[i * 2..i * 2 + 2], 16).unwrap())
}

#[test]
fn rfc8032_keys_and_signatures_remain_wire_compatible() {
    // RFC 8032 section 7.1, TEST 1. Fixed external bytes catch regressions
    // that signing and verifying exclusively with the same library would miss.
    let secret = bytes("9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60");
    let public = bytes("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a");
    let expected = bytes::<64>(concat!(
        "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e06522490155",
        "5fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b"
    ));
    let signing = SigningKey::from_bytes(&secret);
    let verifying = VerifyingKey::from_bytes(&public).unwrap();
    let signature = Signature::from_slice(&expected).unwrap();

    assert_eq!(signing.verifying_key().to_bytes(), public);
    assert_eq!(signing.sign(b"").to_bytes(), expected);
    verifying.verify(b"", &signature).unwrap();
    assert!(verifying.verify(b"changed payload", &signature).is_err());

    let mut forged = expected;
    forged[0] ^= 1;
    assert!(verifying
        .verify(b"", &Signature::from_slice(&forged).unwrap())
        .is_err());
    assert!(Signature::from_slice(&expected[..63]).is_err());
    let foreign = SigningKey::from_bytes(&[9; 32]).verifying_key();
    assert!(foreign.verify(b"", &signature).is_err());
}
