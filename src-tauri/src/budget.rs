use serde::Deserialize;
use std::collections::HashMap;
const LIMIT: u64 = 999_999_999_999;
#[derive(Deserialize)]
struct Budget {
    v: u8,
    pots: Vec<Pot>,
    entries: Vec<Entry>,
}
#[derive(Deserialize)]
struct Pot {
    id: u64,
    name: String,
    start: u64,
    #[serde(default)]
    goal: u64,
}
#[derive(Deserialize)]
struct Entry {
    id: u64,
    n: u64,
    #[serde(rename="type")]
    kind: String,
    to: Option<u64>,
}
pub fn validate(data: &str) -> Result<u64, &'static str> {
    if data.len()>16*1024*1024 {return Err("Data melebihi 16 MB.")}
    let book:Budget=serde_json::from_str(data).map_err(|_|"Format data salah.")?;
    if book.v!=1 || book.pots.is_empty(){return Err("Pos belum tersedia.")}
    let mut balances=HashMap::new();
    for p in book.pots {
        if p.id==0 || p.start>LIMIT || p.goal>LIMIT || p.name.trim().is_empty() || balances.insert(p.id,p.start).is_some(){
            return Err("Periksa nama dan nilai pos.")
        }
    }
    for e in book.entries {
        if e.n==0 || e.n>LIMIT {return Err("Nominal tidak valid.")}
        let value=balances.get_mut(&e.id).ok_or("Pos tidak ada.")?;
        match e.kind.as_str() {
            "in"=>*value=value.checked_add(e.n).filter(|v|*v<=LIMIT).ok_or("Saldo terlalu besar.")?,
            "out" | "move"=>{
                *value=value.checked_sub(e.n).ok_or("Saldo tidak cukup.")?;
                if e.kind=="move" {
                    let target=e.to.filter(|t|*t!=e.id).ok_or("Pilih pos lain.")?;
                    let dest=balances.get_mut(&target).ok_or("Tujuan tidak ada.")?;
                    *dest=dest.checked_add(e.n).filter(|v|*v<=LIMIT).ok_or("Saldo terlalu besar.")?;
                }
            }
            _=>return Err("Jenis transaksi salah.")
        }
    }
    balances.values().try_fold(0_u64,|sum,x|sum.checked_add(*x).filter(|v|*v<=LIMIT).ok_or("Total terlalu besar."))
}
#[cfg(test)]
mod tests {
    use super::*;
    fn run(entry:&str)->Result<u64,&'static str>{
        validate(&format!(r#"{{"v":1,"pots":[{{"id":1,"name":"Jajan","start":150000}},{{"id":2,"name":"Buku","start":0,"goal":100000}}],"entries":[{}]}}"#,entry))
    }
    #[test] fn transfer_preserves_total(){
        assert_eq!(run(r#"{"id":1,"type":"move","to":2,"n":30000}"#),Ok(150000));
    }
    #[test] fn debit(){assert_eq!(run(r#"{"id":1,"type":"out","n":10000}"#),Ok(140000));}
    #[test] fn rejects_overdraft(){ assert!(run(r#"{"id":2,"type":"out","n":1}"#).is_err()); }
    #[test] fn rejects_unknown(){assert!(run(r#"{"id":1,"type":"move","to":3,"n":1}"#).is_err());}
    #[test] fn rejects_bad_goal(){assert!(validate(r#"{"v":1,"pots":[{"id":1,"name":"A","start":1,"goal":-10}],"entries":[]}"#).is_err());}
}
