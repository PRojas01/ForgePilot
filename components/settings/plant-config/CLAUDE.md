# Plant Configuration Settings

Defines the top-level plant identity and operational boundaries for ForgePilot.

## Fields
- **name**: Human-readable plant name (e.g., "Austin Fab-1")
- **location**: Geographic location (city, state, country)
- **timezone**: IANA timezone string used for all scheduling and logging
- **productionLines**: Array of line IDs and descriptions
- **shifts**: Shift definitions with start/end times and rotating patterns
- **holidayCalendar**: Named dates when the plant is idle

## Usage
Loaded at startup by the orchestrator. All loops reference this config to align their schedules and reporting to plant-local time.
