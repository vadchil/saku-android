use serde::Deserialize;
use std::collections::HashMap;
const LIMIT: u64 = 999_999_999_999;
#[derive(Deserialize)]
struct Budget {
    v: u8,
    pots: Vec<Pot>,
    entries: Vec<Entry>,
    #[serde(default = "cash_wallet")]
    wallets: Vec<Wallet>,
}
fn cash() -> u64 {
    1
}
fn cash_wallet() -> Vec<Wallet> {
    vec![Wallet {
        id: 1,
        kind: "cash".into(),
        name: "Tunai".into(),
        archived: false,
    }]
}
#[derive(Deserialize)]
struct Wallet {
    id: u64,
    name: String,
    kind: String,
    #[serde(default)]
    archived: bool,
}
#[derive(Deserialize)]
struct Pot {
    id: u64,
    name: String,
    start: u64,
    #[serde(default = "cash")]
    wallet: u64,
    #[serde(default)]
    goal: u64,
}
#[derive(Deserialize)]
struct Entry {
    #[serde(default)]
    id: u64,
    #[serde(default = "cash")]
    wallet: u64,
    dest: Option<u64>,
    n: u64,
    #[serde(rename = "type")]
    kind: String,
    to: Option<u64>,
}
fn change(
    funds: &mut HashMap<u64, u64>,
    id: u64,
    amount: u64,
    debit: bool,
) -> Result<(), &'static str> {
    let balance = funds.get_mut(&id).ok_or("Dompet tidak ada.")?;
    *balance = if debit {
        balance
            .checked_sub(amount)
            .ok_or("Saldo dompet tidak cukup.")?
    } else {
        balance
            .checked_add(amount)
            .ok_or("Saldo dompet terlalu besar.")?
    };
    Ok(())
}
pub fn validate(data: &str) -> Result<u64, &'static str> {
    if data.len() > 16 * 1024 * 1024 {
        return Err("Data melebihi 16 MB.");
    }
    let book: Budget = serde_json::from_str(data).map_err(|_| "Format data salah.")?;
    if book.v != 1 || book.pots.is_empty() {
        return Err("Pos belum tersedia.");
    }
    let mut balances = HashMap::new();
    let mut funds = HashMap::new();
    for w in &book.wallets {
        if w.id == 0
            || w.name.trim().is_empty()
            || !matches!(w.kind.as_str(), "cash" | "bank" | "ewallet")
            || (w.id == 1 && (w.kind != "cash" || w.archived))
            || funds.insert(w.id, 0).is_some()
        {
            return Err("Dompet tidak valid.");
        }
    }
    if !funds.contains_key(&1) {
        return Err("Dompet Tunai tidak ada.");
    }

    for p in book.pots {
        if p.id == 0
            || p.start > LIMIT
            || p.goal > LIMIT
            || p.name.trim().is_empty()
            || balances.insert(p.id, p.start).is_some()
        {
            return Err("Periksa nama dan nilai pos.");
        }
        change(&mut funds, p.wallet, p.start, false)?;
    }
    for e in book.entries {
        if e.n == 0 || e.n > LIMIT {
            return Err("Nominal tidak valid.");
        }
        if e.kind == "transfer" {
            let dest = e
                .dest
                .filter(|t| *t != e.wallet)
                .ok_or("Pilih dompet lain.")?;
            change(&mut funds, e.wallet, e.n, true)?;
            change(&mut funds, dest, e.n, false)?;
            continue;
        }
        if e.kind != "move" {
            change(&mut funds, e.wallet, e.n, e.kind == "out")?;
        }
        let value = balances.get_mut(&e.id).ok_or("Pos tidak ada.")?;
        match e.kind.as_str() {
            "in" | "opening" => {
                *value = value
                    .checked_add(e.n)
                    .filter(|v| *v <= LIMIT)
                    .ok_or("Saldo terlalu besar.")?
            }
            "out" | "move" => {
                *value = value.checked_sub(e.n).ok_or("Saldo tidak cukup.")?;
                if e.kind == "move" {
                    let target = e.to.filter(|t| *t != e.id).ok_or("Pilih pos lain.")?;
                    let dest = balances.get_mut(&target).ok_or("Tujuan tidak ada.")?;
                    *dest = dest
                        .checked_add(e.n)
                        .filter(|v| *v <= LIMIT)
                        .ok_or("Saldo terlalu besar.")?;
                }
            }
            _ => return Err("Jenis transaksi salah."),
        }
    }
    if book.wallets.iter().any(|w| w.archived && funds[&w.id] != 0) {
        return Err("Dompet arsip harus kosong.");
    }
    balances.values().try_fold(0_u64, |sum, x| {
        sum.checked_add(*x)
            .filter(|v| *v <= LIMIT)
            .ok_or("Total terlalu besar.")
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    fn run(entry: &str) -> Result<u64, &'static str> {
        validate(&format!(
            r#"{{"v":1,"pots":[{{"id":1,"name":"Jajan","start":150000}},{{"id":2,"name":"Buku","start":0,"goal":100000}}],"entries":[{}]}}"#,
            entry
        ))
    }
    #[test]
    fn transfer_preserves_total() {
        assert_eq!(
            run(r#"{"id":1,"type":"move","to":2,"n":30000}"#),
            Ok(150000)
        );
    }
    #[test]
    fn wallet_transfers_are_neutral_and_checked() {
        let data = r#"{"v":1,"wallets":[{"id":1,"kind":"cash","name":"Tunai"},{"id":2,"kind":"bank","name":"Bank"}],"pots":[{"id":1,"name":"Makan","start":100}],"entries":[{"type":"transfer","wallet":1,"dest":2,"n":70},{"type":"out","wallet":2,"id":1,"n":50}]}"#;
        assert_eq!(validate(data), Ok(50));
        assert!(validate(&data.replace("70", "40")).is_err());
        assert!(validate(&data.replace("70", "101")).is_err());
        assert!(validate(&data.replace("\"dest\":2", "\"dest\":1")).is_err());
        assert!(validate(&data.replace("\"dest\":2", "\"dest\":3")).is_err());
        assert_eq!(validate(&data.replace("\"out\"", "\"opening\"")), Ok(150));
    }
    #[test]
    fn debit() {
        assert_eq!(run(r#"{"id":1,"type":"out","n":10000}"#), Ok(140000));
    }
    #[test]
    fn rejects_overdraft() {
        assert!(run(r#"{"id":2,"type":"out","n":1}"#).is_err());
    }
    #[test]
    fn rejects_unknown() {
        assert!(run(r#"{"id":1,"type":"move","to":3,"n":1}"#).is_err());
    }
    #[test]
    fn rejects_bad_goal() {
        assert!(validate(
            r#"{"v":1,"pots":[{"id":1,"name":"A","start":1,"goal":-10}],"entries":[]}"#
        )
        .is_err());
    }
}
