"use client";

import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase-browser";

export default function RequestForm() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const formElement = e.currentTarget;
    const form = new FormData(formElement);
    const supabase = createClient();

    setLoading(true);
    setMessage("");
    setError("");

    try {
      let pictureUrl = "";

      // Optional picture upload
      const picture = form.get("picture");

      if (picture instanceof File && picture.size > 0) {
        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        const maximumFileSize = 5 * 1024 * 1024;

        if (!allowedTypes.includes(picture.type)) {
          throw new Error("Please upload a JPG, PNG, or WEBP picture.");
        }

        if (picture.size > maximumFileSize) {
          throw new Error("The picture must be 5 MB or smaller.");
        }

        const fileExtension =
          picture.name.split(".").pop()?.toLowerCase() || "jpg";

        const filePath = `requests/${crypto.randomUUID()}.${fileExtension}`;

        const { error: uploadError } = await supabase.storage
          .from("request-pictures")
          .upload(filePath, picture, {
            contentType: picture.type,
            upsert: false,
          });

        if (uploadError) {
          throw new Error(`Picture upload failed: ${uploadError.message}`);
        }

        const { data } = supabase.storage
          .from("request-pictures")
          .getPublicUrl(filePath);

        pictureUrl = data.publicUrl;
      }

      const payload = {
        // Empty text is used instead of null because these database
        // columns may still have NOT NULL restrictions.
        full_name: String(form.get("full_name") || "").trim(),
        phone: String(form.get("phone") || "").trim(),

        street_address: String(
          form.get("street_address") || ""
        ).trim(),

        city: String(form.get("city") || "").trim(),
        state: "Texas",

        zip_code: String(form.get("zip_code") || "").trim(),

        household_size: Number(
          form.get("household_size") || 1
        ),

        category: String(form.get("category") || "").trim(),

        items_needed: String(
          form.get("items_needed") || ""
        ).trim(),

        urgency: String(form.get("urgency") || "").trim(),

        picture_url: pictureUrl,

        consent: form.get("consent") === "on",
      };

      const { error: databaseError } = await supabase
        .from("assistance_requests")
        .insert(payload);

      if (databaseError) {
        throw new Error(`Database error: ${databaseError.message}`);
      }

      formElement.reset();

      setMessage(
        "Your request was submitted successfully. We will review it and contact you if needed."
      );
    } catch (caughtError) {
      const errorMessage =
        caughtError instanceof Error
          ? caughtError.message
          : "Something went wrong. Please try again.";

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      {message && <div className="alert">{message}</div>}

      {error && <div className="alert error">{error}</div>}

      <div className="row">
        <label>
          Name{" "}
          <span style={{ color: "#6b7280", fontWeight: 400 }}>
            (Optional)
          </span>

          <input
            name="full_name"
            type="text"
            autoComplete="name"
          />
        </label>

        <label>
          Phone Number{" "}
          <span style={{ color: "#6b7280", fontWeight: 400 }}>
            (Optional)
          </span>

          <input
            name="phone"
            type="tel"
            autoComplete="tel"
          />
        </label>
      </div>

      <label>
        Street Address{" "}
        <span style={{ color: "#dc2626", fontWeight: 600 }}>
          *
        </span>

        <input
          name="street_address"
          type="text"
          autoComplete="street-address"
          required
        />
      </label>

      <div className="row">
        <label>
          City{" "}
          <span style={{ color: "#dc2626", fontWeight: 600 }}>
            *
          </span>

          <select name="city" defaultValue="" required>
            <option value="" disabled>
              -- Select City --
            </option>

            <option value="Wylie">Wylie</option>
            <option value="Murphy">Murphy</option>
            <option value="Sachse">Sachse</option>
          </select>
        </label>

        <label>
          State{" "}
          <span style={{ color: "#dc2626", fontWeight: 600 }}>
            *
          </span>

          <input
            name="state"
            value="Texas"
            readOnly
            required
            style={{
              backgroundColor: "#f3f4f6",
              color: "#374151",
              cursor: "not-allowed",
            }}
          />
        </label>
      </div>

      <div className="row">
        <label>
          ZIP Code{" "}
          <span style={{ color: "#dc2626", fontWeight: 600 }}>
            *
          </span>

          <input
            name="zip_code"
            type="text"
            inputMode="numeric"
            pattern="[0-9]{5}"
            maxLength={5}
            autoComplete="postal-code"
            required
          />
        </label>

        <label>
          Household Size{" "}
          <span style={{ color: "#dc2626", fontWeight: 600 }}>
            *
          </span>

          <input
            name="household_size"
            type="number"
            min={1}
            defaultValue={1}
            required
          />
        </label>
      </div>

      <label>
        Type of Assistance{" "}
        <span style={{ color: "#dc2626", fontWeight: 600 }}>
          *
        </span>

        <select name="category" defaultValue="" required>
          <option value="" disabled>
            -- Select Assistance Type --
          </option>

          <option value="Food">Food</option>
          <option value="Baby items">Baby Items</option>
          <option value="Other essentials">Other essentials</option>
        </select>
      </label>

      <label>
        List the Items You Need{" "}
        <span style={{ color: "#dc2626", fontWeight: 600 }}>
          *
        </span>

        <textarea
          name="items_needed"
          rows={5}
          placeholder="Example: Rice, cooking oil, milk, diapers size 5, and baby formula."
          required
        />
      </label>

      <label>
        Urgency{" "}
        <span style={{ color: "#dc2626", fontWeight: 600 }}>
          *
        </span>

        <select name="urgency" defaultValue="" required>
          <option value="" disabled>
            -- Select Urgency --
          </option>

          <option value="Immediately">Immediately</option>
          <option value="Within a few days">
            Within a Few Days
          </option>
          <option value="Within one week">
            Within One Week
          </option>
          <option value="No urgent deadline">
            No Urgent Deadline
          </option>
        </select>
      </label>

      <label>
        Upload a Picture{" "}
        <span style={{ color: "#6b7280", fontWeight: 400 }}>
          (Optional)
        </span>

        <input
          name="picture"
          type="file"
          accept="image/jpeg,image/png,image/webp"
        />

        <small
          style={{
            display: "block",
            marginTop: 6,
            color: "#6b7280",
          }}
        >
          JPG, PNG, or WEBP. Maximum file size: 5 MB.
        </small>
      </label>

      <label
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 10,
        }}
      >
        <input
          name="consent"
          type="checkbox"
          required
          style={{
            width: 18,
            height: 18,
            marginTop: 2,
            flexShrink: 0,
          }}
        />

        <span>
          I understand that submitting this form does not
          guarantee assistance and that my information will be
          used to review this request.
        </span>
      </label>

      <button
        className="button"
        type="submit"
        disabled={loading}
      >
        {loading ? "Submitting..." : "Submit Request"}
      </button>
    </form>
  );
}