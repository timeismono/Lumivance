package com.lumivance.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.ui.designsystem.gallery.DesignGalleryScreen
import com.lumivance.app.ui.designsystem.gallery.GallerySection

/**
 * Debug-only Living Light Design Gallery (U01).
 * Declared only in src/debug manifest — not present in release APK entry points.
 */
class DesignGalleryActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val mode = when (intent?.getStringExtra(EXTRA_THEME)) {
            "dark" -> LocalExperienceStore.ThemeMode.DARK
            "system" -> LocalExperienceStore.ThemeMode.SYSTEM
            else -> LocalExperienceStore.ThemeMode.LIGHT
        }
        val hc = intent?.getBooleanExtra(EXTRA_HC, false) == true
        val large = intent?.getBooleanExtra(EXTRA_LARGE, false) == true
        val section = when (intent?.getStringExtra(EXTRA_SECTION)) {
            "buttons" -> GallerySection.Buttons
            "select" -> GallerySection.Select
            "states" -> GallerySection.States
            else -> GallerySection.Theme
        }
        setContent {
            DesignGalleryScreen(
                onBack = { finish() },
                initialMode = mode,
                initialHighContrast = hc,
                initialLargePreview = large,
                initialSection = section,
            )
        }
    }

    companion object {
        const val EXTRA_THEME = "theme"
        const val EXTRA_HC = "highContrast"
        const val EXTRA_LARGE = "largePreview"
        const val EXTRA_SECTION = "section"
    }
}
