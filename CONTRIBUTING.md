# Contributing to ForgePilot

## Code of Conduct

Be respectful, constructive, and professional. We're building industrial automation tools — safety and reliability matter.

## How to Contribute

1. **Fork** the repository
2. **Create a branch**: `feature/description` or `fix/description`
3. **Make changes** following the project conventions
4. **Run tests**: `npm test` and `npm run lint`
5. **Commit** using Conventional Commits format
6. **Open a Pull Request**

## Commit Convention

```
type(scope): description

feat:     New feature
fix:      Bug fix
docs:     Documentation
refactor: Code restructuring
test:     Tests
chore:    Maintenance, CI
security: Security fix
```

## Code Conventions

- **JavaScript**: ES2022, CommonJS modules, 2-space indent
- **Python**: PEP 8, snake_case, type hints
- **CLI**: 0 npm dependencies (native modules only)
- **Tests**: Node.js native runner in `tests/run.js`
- **Components**: Each component has `CLAUDE.md` + implementation files
- **No TypeScript**: The project is plain JavaScript

## Pull Request Process

1. Ensure tests pass (`npm test`)
2. Ensure lint passes (`npm run lint`)
3. Update documentation if needed
4. PR requires at least one review

## Project Structure

```
forgepilot/
├── cli/           # CLI tool (JavaScript, 0 deps)
├── components/    # Installable components
├── docs/          # Documentation
├── library/       # Python protocol adapters
├── lib/           # Shared utilities
├── scripts/       # Installers
├── templates/     # Code templates
├── tests/         # Test runner
└── web/           # Web catalog (Express + SPA)
```
