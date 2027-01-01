import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { apiRequest } from "../services/api";
import { DEPARTMENTS, getDepartmentDisplayName } from "../constants/departments";
import "./StudentImport.css";

const initialStudentForm = {
    registrationId: "",
    firstName: "",
    middleName: "",
    lastName: "",
    email: "",
    phoneNumber: "",
    branch: "",
    cgpa: "",
    yearGap: "",
    graduationYear: "",
    skills: ""
};

const StudentImport = ({ onImportSuccess }) => {
    const [file, setFile] = useState(null);
    const [fileInputKey, setFileInputKey] = useState(0);
    const [importLoading, setImportLoading] = useState(false);
    const [importResult, setImportResult] = useState(null);
    const [invitationResult, setInvitationResult] = useState(null);
    const [invitationLoading, setInvitationLoading] = useState(false);
    const [importPreview, setImportPreview] = useState(null);
    const [importError, setImportError] = useState("");

    const [showManualForm, setShowManualForm] = useState(false);
    const [manualForm, setManualForm] = useState(initialStudentForm);
    const [manualLoading, setManualLoading] = useState(false);
    const [manualSuccess, setManualSuccess] = useState("");
    const [manualError, setManualError] = useState("");

    useEffect(() => {
        if (!showManualForm) return undefined;

        const previousOverflow = document.body.style.overflow;
        const handleKeyDown = (event) => {
            if (event.key === "Escape" && !manualLoading) setShowManualForm(false);
        };

        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [showManualForm, manualLoading]);

    const handleUpload = async (event) => {
        event.preventDefault();

        if (!file) {
            setImportError("Please choose a CSV or XLSX file before validating.");
            return;
        }

        try {
            setImportLoading(true);
            setImportError("");
            setImportResult(null);

            const formData = new FormData();
            formData.append("file", file);

            const data = await apiRequest("/placement/preview-students", {
                method: "POST",
                body: formData
            });

            setImportPreview(data);
            setImportResult(null);
        } catch (error) {
            setImportError(error.message || "Unable to import students.");
        } finally {
            setImportLoading(false);
        }
    };

    const handleConfirmImport = async () => {
        if (!file || !importPreview?.summary?.validRecords) return;

        try {
            setImportLoading(true);
            setImportError("");
            const formData = new FormData();
            formData.append("file", file);
            formData.append("confirmImport", "true");

            const data = await apiRequest("/placement/import-students", {
                method: "POST",
                body: formData
            });

            setImportResult(data);
            setInvitationResult(null);
            setImportPreview(null);
            setFile(null);
            setFileInputKey(value => value + 1);
            onImportSuccess?.();
        } catch (error) {
            setImportError(error.message || "Unable to import the validated student records.");
        } finally {
            setImportLoading(false);
        }
    };

    const handleSendInvitations = async () => {
        const studentIds = importResult?.studentIds || [];
        if (!studentIds.length) return;

        try {
            setInvitationLoading(true);
            setImportError("");
            const data = await apiRequest("/placement/send-student-invitations", {
                method: "POST",
                body: JSON.stringify({ studentIds })
            });
            setInvitationResult(data);
        } catch (error) {
            setImportError(error.message || "Unable to send activation invitations.");
        } finally {
            setInvitationLoading(false);
        }
    };

    const handleCancelPreview = () => {
        setImportPreview(null);
        setImportResult(null);
        setInvitationResult(null);
        setImportError("");
        setFile(null);
        setFileInputKey(value => value + 1);
    };

    const handleManualChange = (event) => {
        const { name, value } = event.target;
        setManualForm(current => ({ ...current, [name]: value }));
    };

    const handleManualSubmit = async (event) => {
        event.preventDefault();

        try {
            setManualLoading(true);
            setManualError("");
            setManualSuccess("");

            const payload = {
                registrationId: manualForm.registrationId.trim().toUpperCase(),
                firstName: manualForm.firstName.trim(),
                middleName: manualForm.middleName.trim(),
                lastName: manualForm.lastName.trim(),
                email: manualForm.email.trim().toLowerCase(),
                phoneNumber: manualForm.phoneNumber.trim(),
                branch: manualForm.branch,
                cgpa: Number(manualForm.cgpa),
                yearGap: Number(manualForm.yearGap),
                graduationYear: Number(manualForm.graduationYear),
                skills: manualForm.skills.split(",").map(skill => skill.trim()).filter(Boolean)
            };

            const data = await apiRequest("/placement/students", {
                method: "POST",
                body: JSON.stringify(payload)
            });

            setManualSuccess(data.message || "Student added and invitation email sent.");
            setManualForm(initialStudentForm);
            onImportSuccess?.();
        } catch (error) {
            setManualError(error.message || "Unable to add this student.");
        } finally {
            setManualLoading(false);
        }
    };

    const academicDateParts = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "numeric"
    }).formatToParts(new Date());
    const academicCalendarYear = Number(academicDateParts.find(part => part.type === "year")?.value);
    const academicCalendarMonth = Number(academicDateParts.find(part => part.type === "month")?.value);
    const academicYearEnd = academicCalendarYear + (academicCalendarMonth >= 7 ? 1 : 0);
    const graduationYears = Array.from({ length: 4 }, (_, index) => academicYearEnd + index);

    return (
        <div className="student-add-panel">
            <div className="student-add-heading">
                <div>
                    <span className="student-add-eyebrow">STUDENT ONBOARDING</span>
                    <h2>Add Students</h2>
                    <p>Choose how you want to add students to Placement-360.</p>
                </div>
                <span className="student-add-heading-icon" aria-hidden="true">＋</span>
            </div>

            <div className="student-add-options">
                <article className="student-add-option student-add-option-import">
                    <div className="student-option-topline">
                        <span className="student-option-icon" aria-hidden="true">⇧</span>
                        <span className="student-option-tag">BULK ADD</span>
                    </div>
                    <h3>Import from CSV or Excel</h3>
                    <p>Upload a CSV or Excel file. Review branch, graduation year and student details before importing.</p>
                    <form className="student-upload-form" onSubmit={handleUpload}>
                        <label className="student-file-picker">
                            <input
                                key={fileInputKey}
                                type="file"
                                accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                                onChange={(event) => {
                                    setFile(event.target.files?.[0] || null);
                                    setImportError("");
                                    setImportResult(null);
                                    setInvitationResult(null);
                                    setImportPreview(null);
                                }}
                            />
                            <span className="student-file-picker-button">Choose CSV / Excel file</span>
                            <span className="student-file-name">{file ? file.name : "No file selected"}</span>
                        </label>
                        <button type="submit" className="student-primary-button" disabled={importLoading || !file}>
                            {importLoading ? "Validating..." : "Validate file"}
                        </button>
                    </form>
                    <div className="student-import-template">
                        <a
                            className="student-template-download"
                            href="/student-import-template.csv"
                            download="Placement360_Student_Import_Template.csv"
                        >
                            <span aria-hidden="true">↓</span>
                            Download CSV template
                        </a>
                        <p>
                            Required: <strong>registrationId, firstName, lastName, collegeEmail, phoneNumber,
                            branch, cgpa, yearGap and graduationYear</strong>. Middle name is optional.
                        </p>
                        <p>
                            Use short branch codes: <strong>CSE, IT, ENTC, MECH, EE, CE, CHEM, INSTRU, TX or PROD</strong>.
                            Enter CGPA on a 10-point scale and yearGap as a whole number (0 = no gap).
                            Graduation year must belong to one of the four active cohorts.
                        </p>
                    </div>
                    <span className="student-option-footnote">Supported formats: .csv and .xlsx · Maximum size: 5 MB</span>
                    {importError && <p className="student-form-error" role="alert">{importError}</p>}
                    {importPreview && (
                        <div className="student-import-preview" aria-live="polite">
                            <div className="student-import-preview-heading">
                                <div>
                                    <h4>Validation preview</h4>
                                    <p>No records have been imported yet. Review the results before confirming.</p>
                                </div>
                                <span className="student-import-preview-state">READY TO REVIEW</span>
                            </div>
                            <div className="student-import-summary">
                                <div><small>Total rows</small><strong>{importPreview.summary?.totalRows ?? 0}</strong></div>
                                <div><small>Valid new records</small><strong>{importPreview.summary?.validRecords ?? 0}</strong></div>
                                <div><small>Invalid / duplicate</small><strong>{importPreview.summary?.invalidRecords ?? 0}</strong></div>
                            </div>
                            {importPreview.records?.length > 0 ? (
                                <div className="student-import-preview-table-wrap">
                                    <table className="student-import-preview-table">
                                        <thead>
                                            <tr>
                                                <th>Row</th>
                                                <th>Registration ID</th>
                                                <th>First name</th>
                                                <th>Middle name</th>
                                                <th>Last name</th>
                                                <th>College email</th>
                                                <th>Phone</th>
                                                <th>Branch</th>
                                                <th>CGPA</th>
                                                <th>Year gap</th>
                                                <th>Study year</th>
                                                <th>Graduation year</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {importPreview.records.map((student) => (
                                                <tr key={student.row}>
                                                    <td>{student.row}</td>
                                                    <td>{student.registrationId}</td>
                                                    <td>{student.firstName}</td>
                                                    <td>{student.middleName || "—"}</td>
                                                    <td>{student.lastName}</td>
                                                    <td>{student.email}</td>
                                                    <td>{student.phoneNumber}</td>
                                                    <td>{getDepartmentDisplayName(student.branch)}</td>
                                                    <td>{student.cgpa}</td>
                                                    <td>{student.yearGap}</td>
                                                    <td>{student.yearLabel}</td>
                                                    <td>{student.graduationYear}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                    {importPreview.recordsPreviewLimited && <p className="student-import-preview-note">Showing the first 100 valid records. All valid records will be included when you confirm.</p>}
                                </div>
                            ) : <p className="student-import-preview-note">There are no valid new student records in this file.</p>}
                            {importPreview.errors?.length > 0 && (
                                <details className="student-import-issues">
                                    <summary>Review {importPreview.errors.length} row issue(s)</summary>
                                    <ul>
                                        {importPreview.errors.map((item, index) => (
                                            <li key={index}>Row {item.row || "—"}{item.email ? " · " + item.email : ""}: {item.message}</li>
                                        ))}
                                    </ul>
                                </details>
                            )}
                            <div className="student-import-confirm-actions">
                                <button type="button" className="student-cancel-button" onClick={handleCancelPreview} disabled={importLoading}>Cancel</button>
                                <button type="button" className="student-primary-button" onClick={handleConfirmImport} disabled={importLoading || !importPreview.summary?.validRecords}>
                                    {importLoading ? "Importing..." : "Confirm & import " + importPreview.summary?.validRecords + " records"}
                                </button>
                            </div>
                        </div>
                    )}

                    {importResult && (
                        <div className="student-import-result" role="status">
                            <strong>{importResult.message}</strong>
                            <span>{importResult.summary?.imported ?? 0} added</span>
                            <span>{importResult.summary?.skipped ?? 0} skipped</span>
                            {importResult.summary?.imported > 0 && importResult.studentIds?.length > 0 && (!invitationResult || invitationResult.summary?.failed > 0) && (
                                <button type="button" className="student-primary-button" onClick={handleSendInvitations} disabled={invitationLoading}>
                                    {invitationLoading ? "Sending invitations..." : invitationResult?.summary?.failed > 0
                                        ? `Retry ${invitationResult.summary.failed} failed invitations`
                                        : `Send activation emails to ${importResult.studentIds.length} students`}
                                </button>
                            )}
                            {invitationResult && (
                                <div className="student-import-result" role="status">
                                    <strong>Activation invitation results</strong>
                                    <span>{invitationResult.summary?.sent ?? 0} emails sent</span>
                                    <span>{invitationResult.summary?.failed ?? 0} failed</span>
                                    {invitationResult.summary?.skipped > 0 && <span>{invitationResult.summary.skipped} skipped</span>}
                                    {invitationResult.errors?.length > 0 && (
                                        <details>
                                            <summary>Review failed invitations</summary>
                                            <ul>{invitationResult.errors.map((item, index) => <li key={index}>{item.email}: {item.message}</li>)}</ul>
                                        </details>
                                    )}
                                </div>
                            )}
                            {importResult.errors?.length > 0 && (
                                <details>
                                    <summary>View import issues</summary>
                                    <ul>
                                        {importResult.errors.map((item, index) => (
                                            <li key={index}>
                                                {typeof item === "string" ? item : (item.email ? item.email + ": " : "") + (item.message || JSON.stringify(item))}
                                            </li>
                                        ))}
                                    </ul>
                                </details>
                            )}
                        </div>
                    )}
                </article>

                <article className="student-add-option student-add-option-manual">
                    <div className="student-option-topline">
                        <span className="student-option-icon" aria-hidden="true">＋</span>
                        <span className="student-option-tag">SINGLE ADD</span>
                    </div>
                    <h3>Add manually</h3>
                    <p>Enter one student's details directly. The student receives an email to create their password.</p>
                    <button
                        type="button"
                        className="student-secondary-button"
                        onClick={() => {
                            setShowManualForm(value => !value);
                            setManualError("");
                            setManualSuccess("");
                        }}
                    >
                        {showManualForm ? "Close student form" : "Add student manually"}
                        <span aria-hidden="true">{showManualForm ? "−" : "→"}</span>
                    </button>
                    <span className="student-option-footnote">Required: registration ID, first and last name, college email, phone, branch, CGPA, year gap and graduation year. Middle name and skills are optional.</span>
                </article>
            </div>

            {showManualForm && createPortal((
                <div
                    className="student-manual-backdrop"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget && !manualLoading) setShowManualForm(false);
                    }}
                >
                    <section
                        className="student-manual-form"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="student-manual-title"
                        aria-describedby="student-manual-description"
                    >
                        <div className="student-manual-modal-top">
                            <div className="student-manual-modal-mark" aria-hidden="true">＋</div>
                            <div className="student-manual-form-heading">
                                <span className="student-add-eyebrow">SINGLE STUDENT ENTRY</span>
                                <h3 id="student-manual-title">Add a new student</h3>
                                <p id="student-manual-description">Enter the same academic and contact details used in the CSV template.</p>
                            </div>
                            <button
                                type="button"
                                className="student-manual-close"
                                aria-label="Close add student form"
                                onClick={() => !manualLoading && setShowManualForm(false)}
                                disabled={manualLoading}
                            >
                                ×
                            </button>
                        </div>

                        <div className="student-manual-form-body">
                            <div className="student-manual-form-meta">
                                <span><b>*</b> Required fields</span>
                                <small>Student will receive an account-activation email.</small>
                            </div>

                            <form onSubmit={handleManualSubmit}>
                                <div className="student-manual-grid">
                                    <label className="student-form-field">
                                        <span>Registration ID <b>*</b></span>
                                        <input
                                            name="registrationId"
                                            value={manualForm.registrationId}
                                            onChange={handleManualChange}
                                            placeholder="e.g. 2027CSE001"
                                            maxLength={50}
                                            autoComplete="off"
                                            required
                                        />
                                    </label>

                                    <label className="student-form-field">
                                        <span>First name <b>*</b></span>
                                        <input
                                            name="firstName"
                                            value={manualForm.firstName}
                                            onChange={handleManualChange}
                                            placeholder="e.g. Aarav"
                                            maxLength={50}
                                            autoComplete="given-name"
                                            required
                                        />
                                    </label>

                                    <label className="student-form-field">
                                        <span>Middle name <small>Optional</small></span>
                                        <input
                                            name="middleName"
                                            value={manualForm.middleName}
                                            onChange={handleManualChange}
                                            placeholder="e.g. Kumar"
                                            maxLength={50}
                                            autoComplete="additional-name"
                                        />
                                    </label>

                                    <label className="student-form-field">
                                        <span>Last name <b>*</b></span>
                                        <input
                                            name="lastName"
                                            value={manualForm.lastName}
                                            onChange={handleManualChange}
                                            placeholder="e.g. Sharma"
                                            maxLength={50}
                                            autoComplete="family-name"
                                            required
                                        />
                                    </label>

                                    <label className="student-form-field">
                                        <span>Branch <b>*</b></span>
                                        <select name="branch" value={manualForm.branch} onChange={handleManualChange} required>
                                            <option value="">Select branch</option>
                                            {DEPARTMENTS.map(department => (
                                                <option value={department} key={department}>{getDepartmentDisplayName(department)}</option>
                                            ))}
                                        </select>
                                    </label>

                                    <label className="student-form-field">
                                        <span>College email <b>*</b></span>
                                        <input
                                            type="email"
                                            name="email"
                                            value={manualForm.email}
                                            onChange={handleManualChange}
                                            placeholder="student@college.edu"
                                            autoComplete="email"
                                            maxLength={254}
                                            required
                                        />
                                    </label>

                                    <label className="student-form-field">
                                        <span>Phone number <b>*</b></span>
                                        <input
                                            type="tel"
                                            name="phoneNumber"
                                            value={manualForm.phoneNumber}
                                            onChange={handleManualChange}
                                            placeholder="e.g. +91 9876543210"
                                            autoComplete="tel"
                                            inputMode="tel"
                                            maxLength={20}
                                            pattern="\+?[0-9\s()\-]{10,20}"
                                            title="Enter a 10–15 digit phone number. Country code is optional."
                                            required
                                        />
                                    </label>

                                    <label className="student-form-field">
                                        <span>CGPA <b>*</b></span>
                                        <input
                                            type="number"
                                            name="cgpa"
                                            value={manualForm.cgpa}
                                            onChange={handleManualChange}
                                            placeholder="e.g. 8.25"
                                            min="0"
                                            max="10"
                                            step="0.01"
                                            inputMode="decimal"
                                            required
                                        />
                                        <small>Enter CGPA on a 10-point scale.</small>
                                    </label>

                                    <label className="student-form-field">
                                        <span>Year gap <b>*</b></span>
                                        <input
                                            type="number"
                                            name="yearGap"
                                            value={manualForm.yearGap}
                                            onChange={handleManualChange}
                                            placeholder="0"
                                            min="0"
                                            max="20"
                                            step="1"
                                            inputMode="numeric"
                                            required
                                        />
                                        <small>Enter 0 when there is no academic gap.</small>
                                    </label>

                                    <label className="student-form-field">
                                        <span>Graduation year <b>*</b></span>
                                        <select name="graduationYear" value={manualForm.graduationYear} onChange={handleManualChange} required>
                                            <option value="">Select graduation year</option>
                                            {graduationYears.map(year => <option value={year} key={year}>{year}</option>)}
                                        </select>
                                    </label>

                                    <label className="student-form-field student-form-field-full">
                                        <span>Skills <small>Optional</small></span>
                                        <input
                                            name="skills"
                                            value={manualForm.skills}
                                            onChange={handleManualChange}
                                            placeholder="e.g. React, JavaScript, Python"
                                        />
                                        <small>Separate multiple skills with commas (up to 30).</small>
                                    </label>
                                </div>

                                {manualError && <p className="student-form-error" role="alert">{manualError}</p>}
                                {manualSuccess && <p className="student-form-success" role="status">{manualSuccess}</p>}

                                <div className="student-manual-actions">
                                    <button
                                        type="button"
                                        className="student-cancel-button"
                                        onClick={() => {
                                            setShowManualForm(false);
                                            setManualForm(initialStudentForm);
                                            setManualError("");
                                            setManualSuccess("");
                                        }}
                                        disabled={manualLoading}
                                    >
                                        Cancel
                                    </button>
                                    <button type="submit" className="student-primary-button" disabled={manualLoading}>
                                        {manualLoading ? "Adding student..." : "Add student & send invite"}
                                        {!manualLoading && <span aria-hidden="true">→</span>}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </section>
                </div>
                ), document.body)}
        </div>
    );
};

export default StudentImport;
