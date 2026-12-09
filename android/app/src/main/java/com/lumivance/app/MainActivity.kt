package com.lumivance.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import com.lumivance.app.data.LocalExperienceStore
import com.lumivance.app.data.LocalHomeStore
import com.lumivance.app.data.LocalLifeStore
import com.lumivance.app.data.LocalMemoryStore
import com.lumivance.app.data.LocalModulesStore
import com.lumivance.app.data.LocalPersonalStore
import com.lumivance.app.data.LocalSensitiveStore
import com.lumivance.app.ui.shell.AppShell
import com.lumivance.app.ui.theme.LumivanceTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val lifeStore = LocalLifeStore(applicationContext)
        val homeStore = LocalHomeStore(applicationContext)
        val sensitiveStore = LocalSensitiveStore(applicationContext)
        val personalStore = LocalPersonalStore(applicationContext)
        val memoryStore = LocalMemoryStore(applicationContext)
        val experienceStore = LocalExperienceStore(applicationContext)
        val modulesStore = LocalModulesStore(applicationContext)
        setContent {
            var themeTick by remember { mutableStateOf(0) }
            val themeMode = remember(themeTick) { experienceStore.themeMode() }
            val highContrast = remember(themeTick) { experienceStore.highContrast() }
            LumivanceTheme(themeMode = themeMode, highContrast = highContrast) {
                Surface(modifier = Modifier.fillMaxSize()) {
                    AppShell(
                        lifeStore = lifeStore,
                        homeStore = homeStore,
                        sensitiveStore = sensitiveStore,
                        personalStore = personalStore,
                        memoryStore = memoryStore,
                        experienceStore = experienceStore,
                        modulesStore = modulesStore,
                        onExperienceChanged = { themeTick++ },
                    )
                }
            }
        }
    }
}
