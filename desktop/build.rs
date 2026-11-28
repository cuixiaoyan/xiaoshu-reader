fn main() {
    println!("cargo:rerun-if-changed=../Feed.js");
    tauri_build::build();
}
