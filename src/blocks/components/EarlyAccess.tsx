"use client";

import { useId, useState } from "react";
import NotConnectedForm from "../NotConnectedForm.js";

/**
 * "Enter password": a button opening a password field, for people let into a drop before it opens. Laid out but
 * not connected yet: entering one says so.
 */
export default function EarlyAccess() {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="t-market-access">
      <button type="button" className="t-market-access-toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((was) => !was)}>
        Enter password
      </button>
      <div id={id} hidden={!open}>
        <NotConnectedForm className="t-market-form" label="Early access" notice="Early access isn't connected yet.">
          <label className="t-field">
            <span>Password</span>
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button type="submit" className="t-button t-button-solid">
            Enter
          </button>
        </NotConnectedForm>
      </div>
    </div>
  );
}
