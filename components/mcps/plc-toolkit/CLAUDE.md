# PLC Toolkit MCP Adapter

## Source
Real implementation adapted from [Adjoint-uk/plc-toolkit](https://github.com/Adjoint-uk/plc-toolkit) — LLM-native IEC 61131-3 PLC development toolkit with MCP server (Rust).

## Description
Vendor-neutral IEC 61131-3 Structured Text compiler toolkit. Compile, validate, and manage PLC programs through LLM agents. Uses RuSTy compiler backend targeting LLVM IR for x86, ARM, RISC-V, WASM, or ESP32.

## Capabilities
- **Compile**: Compile Structured Text (ST) programs to native machine code
- **Validate**: Syntax and semantic analysis with structured JSON diagnostics
- **Multi-vendor import**: Parse PLCopen XML, Rockwell L5X, Siemens SimaticML (roadmap)

## Tools Provided
- `plc_validate` — validate Structured Text syntax
- `plc_compile` — compile ST to native code
- `plc_explain_error` — look up diagnostic explanations
- `plc_list_examples` — list built-in example programs

## Example Programs
- `counter.st` — Simple counter
- `blink.st` — Toggle output on timer
- `motor_control.st` — Industrial motor start/stop with interlocks

## Configuration
- `compiler_path`: Path to RuSTy compiler (default: `rustyc`)
- `examples_dir`: Directory with .st example files
